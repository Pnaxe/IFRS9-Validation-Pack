import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Sparkles, Send, Download } from 'lucide-react'
import { getECLAIAnalysis } from '../api/api'
import './ECLAIReport.css'

function inlineFormat(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`b-${idx}`}>{part.slice(2, -2)}</strong>
    }
    return <span key={`t-${idx}`}>{part}</span>
  })
}

function parseTable(block) {
  const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
  const rows = lines
    .filter((l) => l.includes('|'))
    .map((l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()))

  if (rows.length < 2) return null
  const header = rows[0]
  const body = rows.slice(1).filter((r) => !r.every((c) => /^-+$/.test(c.replace(/:/g, ''))))

  if (!body.length) return null

  return { header, body }
}

function ReportRenderer({ text }) {
  const blocks = useMemo(() => String(text || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean), [text])

  return (
    <div className="ecl-ai-render">
      {blocks.map((block, idx) => {
        if (block.startsWith('## ')) {
          return <h2 key={`h2-${idx}`}>{block.replace(/^##\s+/, '')}</h2>
        }
        if (block.startsWith('### ')) {
          return <h3 key={`h3-${idx}`}>{block.replace(/^###\s+/, '')}</h3>
        }
        if (block === '---') {
          return <hr key={`hr-${idx}`} />
        }
        if (block.includes('|') && block.split('\n').length >= 2) {
          const table = parseTable(block)
          if (table) {
            return (
              <div key={`tbl-${idx}`} className="ecl-ai-table-wrap">
                <table className="ecl-ai-table">
                  <thead>
                    <tr>
                      {table.header.map((h, i) => (
                        <th key={`th-${idx}-${i}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.body.map((row, rIdx) => (
                      <tr key={`tr-${idx}-${rIdx}`}>
                        {row.map((cell, cIdx) => (
                          <td key={`td-${idx}-${rIdx}-${cIdx}`}>{inlineFormat(cell)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        }
        if (block.split('\n').every((line) => line.trim().startsWith('- '))) {
          return (
            <ul key={`ul-${idx}`}>
              {block.split('\n').map((line, liIdx) => (
                <li key={`li-${idx}-${liIdx}`}>{inlineFormat(line.replace(/^-\s+/, ''))}</li>
              ))}
            </ul>
          )
        }
        return <p key={`p-${idx}`}>{inlineFormat(block)}</p>
      })}
    </div>
  )
}

export default function ECLAIReport() {
  const [searchParams] = useSearchParams()
  const ficMisDate = searchParams.get('fic_mis_date') || ''
  const runKey = Number(searchParams.get('run_key') || '1')
  const initialPrompt = searchParams.get('prompt') || ''

  const [prompt, setPrompt] = useState(initialPrompt)
  const [reportText, setReportText] = useState('')
  const [chat, setChat] = useState([])
  const [model, setModel] = useState('')

  const aiMutation = useMutation({
    mutationFn: (userMessage) =>
      getECLAIAnalysis({
        fic_mis_date: ficMisDate,
        run_key: runKey,
        user_message: userMessage || undefined,
      }),
    onSuccess: (res, userMessage) => {
      if (userMessage && userMessage.trim()) {
        setChat((prev) => [...prev, { role: 'user', content: userMessage.trim() }])
      }
      setChat((prev) => [...prev, { role: 'assistant', content: res.analysis || '' }])
      setReportText(res.analysis || '')
      setModel(res.model || '')
      setPrompt('')
    },
  })

  useEffect(() => {
    if (!ficMisDate || !runKey) return
    aiMutation.mutate(initialPrompt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficMisDate, runKey])

  const exportReport = () => {
    const blob = new Blob([reportText || ''], { type: 'text/markdown;charset=utf-8' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ecl_ai_report_${ficMisDate}_run_${runKey}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  }

  const runPrompt = () => {
    if (!ficMisDate || !runKey || aiMutation.isPending) return
    aiMutation.mutate(prompt)
  }

  return (
    <div className="ecl-ai-page">
      <div className="ecl-ai-topbar">
        <div>
          <h1>ECL Report Analysis & Management Summary</h1>
          <p>
            FIC MIS Date: <strong>{ficMisDate || '-'}</strong> | Run Key: <strong>{runKey}</strong>
          </p>
        </div>
        <div className="ecl-ai-topbar-actions">
          <Link to="/ecl-analysis" className="btn-checklist">
            <ArrowLeft size={16} />
            Back to ECL Analysis
          </Link>
          <button type="button" className="btn-checklist" onClick={exportReport} disabled={!reportText}>
            <Download size={16} />
            Export Report
          </button>
        </div>
      </div>

      <div className="ecl-ai-input-row">
        <input
          type="text"
          className="filter-input"
          placeholder="Ask follow-up question about this report"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') runPrompt()
          }}
        />
        <button type="button" className="btn-checklist" onClick={runPrompt} disabled={aiMutation.isPending}>
          <Send size={16} />
          Send
        </button>
        <button type="button" className="btn-checklist" onClick={() => aiMutation.mutate('')} disabled={aiMutation.isPending}>
          <Sparkles size={16} />
          Regenerate
        </button>
      </div>

      <div className="ecl-ai-meta">
        {aiMutation.isPending ? 'Running AI analysis...' : model ? `Source: ${model === 'local-heuristic' ? 'Fallback' : 'Claude'} (${model})` : ''}
        {aiMutation.isError && ` | Error: ${aiMutation.error?.response?.data?.detail || aiMutation.error?.message || 'Request failed'}`}
      </div>

      <div className="ecl-ai-layout">
        <section className="ecl-ai-card">
          <h2>Formatted Report</h2>
          {!reportText ? <p>No report generated yet.</p> : <ReportRenderer text={reportText} />}
        </section>

        <section className="ecl-ai-card">
          <h2>Editable Report</h2>
          <textarea value={reportText} onChange={(e) => setReportText(e.target.value)} className="ecl-ai-editor" />
        </section>

        <section className="ecl-ai-card">
          <h2>Chat History</h2>
          <div className="ecl-ai-chat">
            {chat.length === 0 ? (
              <p>No chat yet.</p>
            ) : (
              chat.map((m, i) => (
                <div key={`m-${i}`} className={`ecl-ai-msg ecl-ai-msg-${m.role}`}>
                  <strong>{m.role === 'user' ? 'You' : 'AI'}</strong>
                  <div>{m.content}</div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
