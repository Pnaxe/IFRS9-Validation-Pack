"""
Data Management Service
"""
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from sqlalchemy import text
import re
from app.models.validation_models import DataFile, DimRun
from app.schemas.data_management import DataFileCreate

class DataManagementService:
    def __init__(self, db: Session):
        self.db = db
    
    def create_data_file(self, file_data: DataFileCreate):
        """Create a new data file record"""
        from app.schemas.data_management import DataFileResponse
        db_file = DataFile(
            filename=file_data.filename,
            file_type=file_data.file_type,
            file_size=file_data.file_size,
            file_path=file_data.file_path,
            status=file_data.status,
            uploaded_at=datetime.now()
        )
        self.db.add(db_file)
        self.db.commit()
        self.db.refresh(db_file)
        return DataFileResponse.model_validate(db_file)
    
    def get_data_files(self, skip: int = 0, limit: int = 100, file_type: Optional[str] = None):
        """Get list of data files"""
        from app.schemas.data_management import DataFileResponse
        query = self.db.query(DataFile)
        if file_type:
            query = query.filter(DataFile.file_type == file_type)
        files = query.order_by(DataFile.uploaded_at.desc()).offset(skip).limit(limit).all()
        result = []
        for file in files:
            file_dict = DataFileResponse.model_validate(file).model_dump()
            file_dict['download_url'] = f"/api/v1/data-management/files/{file.id}/download"
            result.append(file_dict)
        return result
    
    def get_data_file(self, file_id: int):
        """Get a specific data file"""
        from app.schemas.data_management import DataFileResponse
        file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if file:
            result = DataFileResponse.model_validate(file).model_dump()
            result['download_url'] = f"/api/v1/data-management/files/{file.id}/download"
            return result
        return None
    
    def delete_data_file(self, file_id: int) -> bool:
        """Delete a data file"""
        db_file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if db_file:
            self.db.delete(db_file)
            self.db.commit()
            return True
        return False
    
    def update_file_status(self, file_id: int, status: str):
        """Update file status"""
        from app.schemas.data_management import DataFileResponse
        db_file = self.db.query(DataFile).filter(DataFile.id == file_id).first()
        if db_file:
            db_file.status = status
            if status == 'completed':
                db_file.processed_at = datetime.now()
            self.db.commit()
            self.db.refresh(db_file)
            result = DataFileResponse.model_validate(db_file).model_dump()
            result['download_url'] = f"/api/v1/data-management/files/{file_id}/download"
            return result
        return None

    def _safe_ident(self, value: str) -> str:
        if not re.match(r"^[A-Za-z0-9_]+$", value or ""):
            raise ValueError(f"Unsafe identifier: {value}")
        return value

    def get_source_table_status(self):
        """
        Source table status from staging tables (stg_*), not from fact tables.
        Includes row count, freshness, and date/run breakdown where available.
        """
        db_name = self.db.execute(text("SELECT DATABASE()")).scalar()
        if not db_name:
            return {"source_tables": [], "upload_history": [], "last_successful_load": None}

        table_rows = self.db.execute(
            text(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = :db
                  AND table_name LIKE 'stg_%'
                ORDER BY table_name
                """
            ),
            {"db": db_name},
        ).fetchall()
        source_tables = [r[0] for r in table_rows]

        if not source_tables:
            return {"source_tables": [], "upload_history": [], "last_successful_load": None}

        cols = self.db.execute(
            text(
                """
                SELECT table_name, column_name
                FROM information_schema.columns
                WHERE table_schema = :db
                  AND table_name LIKE 'stg_%'
                ORDER BY table_name, ordinal_position
                """
            ),
            {"db": db_name},
        ).fetchall()
        table_cols = {}
        for t, c in cols:
            table_cols.setdefault(t, []).append(c)

        def _pick_col(col_list, candidates):
            low_map = {c.lower(): c for c in col_list}
            for cand in candidates:
                if cand in low_map:
                    return low_map[cand]
            return None

        dim_run_rows = (
            self.db.query(DimRun.date, DimRun.latest_run_skey)
            .order_by(DimRun.date.desc(), DimRun.latest_run_skey.desc())
            .all()
        )
        dim_run_map = {}
        for run_date, run_key in dim_run_rows:
            key = str(run_date) if run_date is not None else None
            if key and key not in dim_run_map:
                dim_run_map[key] = int(run_key) if run_key is not None else None

        now = datetime.utcnow()
        results = []
        upload_history = []
        last_successful_load = None

        for tbl in source_tables:
            safe_tbl = self._safe_ident(tbl)
            cols_list = table_cols.get(tbl, [])
            row_count = self.db.execute(text(f"SELECT COUNT(*) FROM `{safe_tbl}`")).scalar() or 0

            load_ts_col = _pick_col(cols_list, ["updated_at", "created_at", "uploaded_at"])
            date_col = _pick_col(cols_list, ["fic_mis_date", "date", "mis_date", "as_of_date"])
            run_col = _pick_col(cols_list, ["n_load_run_id", "n_run_key", "run_key", "load_run_id", "upload_id"])

            last_loaded_at = None
            if load_ts_col:
                safe_load_ts = self._safe_ident(load_ts_col)
                last_loaded_at = self.db.execute(
                    text(f"SELECT MAX(`{safe_load_ts}`) FROM `{safe_tbl}`")
                ).scalar()

            recent_runs = []
            latest_fic_mis_date = None
            latest_run_key = None
            if date_col and run_col:
                safe_date = self._safe_ident(date_col)
                safe_run = self._safe_ident(run_col)
                recent = self.db.execute(
                    text(
                        f"""
                        SELECT `{safe_date}` AS d, `{safe_run}` AS r, COUNT(*) AS c
                        FROM `{safe_tbl}`
                        GROUP BY `{safe_date}`, `{safe_run}`
                        ORDER BY `{safe_date}` DESC, `{safe_run}` DESC
                        LIMIT 10
                        """
                    )
                ).fetchall()
                recent_runs = [{"fic_mis_date": str(r[0]) if r[0] is not None else None, "run_key": r[1], "row_count": int(r[2])} for r in recent]
                if recent_runs:
                    latest_fic_mis_date = recent_runs[0]["fic_mis_date"]
                    latest_run_key = recent_runs[0]["run_key"]
            elif date_col:
                safe_date = self._safe_ident(date_col)
                recent = self.db.execute(
                    text(
                        f"""
                        SELECT `{safe_date}` AS d, COUNT(*) AS c
                        FROM `{safe_tbl}`
                        GROUP BY `{safe_date}`
                        ORDER BY `{safe_date}` DESC
                        LIMIT 10
                        """
                    )
                ).fetchall()
                recent_runs = [{"fic_mis_date": str(r[0]) if r[0] is not None else None, "run_key": None, "row_count": int(r[1])} for r in recent]
                if recent_runs:
                    latest_fic_mis_date = recent_runs[0]["fic_mis_date"]

            related_upload = f"{tbl}_upload"
            related_upload_exists = related_upload in table_cols
            if related_upload_exists:
                safe_upload = self._safe_ident(related_upload)
                upload_rows = self.db.execute(
                    text(
                        f"""
                        SELECT id, file_name, total_rows, processed_rows, status, error_message, created_at, updated_at
                        FROM `{safe_upload}`
                        ORDER BY COALESCE(updated_at, created_at) DESC
                        LIMIT 10
                        """
                    )
                ).fetchall()
                for r in upload_rows:
                    upload_history.append(
                        {
                            "source_table": tbl,
                            "upload_table": related_upload,
                            "upload_id": r[0],
                            "file_name": r[1],
                            "total_rows": r[2],
                            "processed_rows": r[3],
                            "status": r[4],
                            "error_message": r[5],
                            "created_at": r[6].isoformat() if r[6] else None,
                            "updated_at": r[7].isoformat() if r[7] else None,
                        }
                    )
                success_ts = self.db.execute(
                    text(
                        f"""
                        SELECT MAX(COALESCE(updated_at, created_at))
                        FROM `{safe_upload}`
                        WHERE LOWER(status)='completed'
                        """
                    )
                ).scalar()
                if success_ts and (not last_loaded_at or success_ts > last_loaded_at):
                    last_loaded_at = success_ts

            status = "Unknown"
            if last_loaded_at:
                delta = now - last_loaded_at.replace(tzinfo=None) if getattr(last_loaded_at, "tzinfo", None) else now - last_loaded_at
                freshness_hours = round(delta.total_seconds() / 3600, 2)
                if freshness_hours <= 24:
                    status = "Fresh"
                elif freshness_hours <= 72:
                    status = "Aging"
                else:
                    status = "Stale"

                if last_successful_load is None or last_loaded_at > last_successful_load:
                    last_successful_load = last_loaded_at

            results.append(
                {
                    "table_name": tbl,
                    "row_count": int(row_count),
                    "latest_fic_mis_date": latest_fic_mis_date,
                    "latest_run_key": dim_run_map.get(latest_fic_mis_date, latest_run_key),
                    "last_loaded_at": last_loaded_at.isoformat() if last_loaded_at else None,
                    "status": status,
                    "has_fic_mis_date": date_col is not None,
                    "has_run_key": run_col is not None,
                    "recent_runs": recent_runs,
                }
            )

        upload_history = sorted(
            upload_history,
            key=lambda x: x.get("updated_at") or x.get("created_at") or "",
            reverse=True,
        )

        return {
            "source_tables": results,
            "upload_history": upload_history,
            "dim_runs": [{"fic_mis_date": k, "latest_run_key": v} for k, v in dim_run_map.items()],
            "last_successful_load": last_successful_load.isoformat() if last_successful_load else None,
        }
