import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listSandboxFiles, readSandboxFile } from '../../services/files.js'

function makeTree(files) {
  const root = { name: '', path: '', type: 'directory', children: new Map() }
  for (const path of files) {
    const parts = path.split('/').filter(Boolean)
    let current = root
    parts.forEach((name, index) => {
      const isFile = index === parts.length - 1
      const childPath = current.path ? `${current.path}/${name}` : name
      if (!current.children.has(name)) {
        current.children.set(name, {
          name,
          path: childPath,
          type: isFile ? 'file' : 'directory',
          children: new Map(),
        })
      }
      current = current.children.get(name)
    })
  }
  return root
}

function FileTreeNode({ node, depth, selectedPath, expanded, onToggle, onSelect }) {
  const isExpanded = expanded.has(node.path)
  const children = [...node.children.values()].sort((left, right) => {
    if (left.type !== right.type) return left.type === 'directory' ? -1 : 1
    return left.name.localeCompare(right.name)
  })

  return (
    <>
      <button
        type="button"
        className={`file-tree-row${node.type === 'directory' ? ' is-directory' : ''}${selectedPath === node.path ? ' is-selected' : ''}`}
        style={{ '--tree-depth': depth }}
        onClick={() => node.type === 'directory' ? onToggle(node.path) : onSelect(node.path)}
        aria-expanded={node.type === 'directory' ? isExpanded : undefined}
        title={node.path}
      >
        <span className="file-tree-glyph" aria-hidden="true">{node.type === 'directory' ? (isExpanded ? '▾' : '▸') : '·'}</span>
        <span className="file-tree-name">{node.name}</span>
      </button>
      {node.type === 'directory' && isExpanded && children.map((child) => (
        <FileTreeNode
          key={child.path}
          node={child}
          depth={depth + 1}
          selectedPath={selectedPath}
          expanded={expanded}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}

export default function CodeExplorer({ sandboxId, active }) {
  const [files, setFiles] = useState([])
  const [filesForAgent, setFilesForAgent] = useState('')
  const [loadedAgent, setLoadedAgent] = useState('')
  const [error, setError] = useState('')
  const [errorForAgent, setErrorForAgent] = useState('')
  const [selectedPath, setSelectedPath] = useState('')
  const [selectedAgent, setSelectedAgent] = useState('')
  const [content, setContent] = useState('')
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState('')
  const [expanded, setExpanded] = useState(() => new Set(['src', 'public']))
  const requestSequence = useRef(0)
  const tree = useMemo(() => makeTree(files), [files])

  const loadFiles = useCallback(async () => {
    if (!sandboxId) return
    const sequence = ++requestSequence.current
    try {
      const nextFiles = await listSandboxFiles(sandboxId)
      if (sequence !== requestSequence.current) return
      setFiles(nextFiles)
      setFilesForAgent(sandboxId)
      setSelectedPath('')
      setContent('')
      setError('')
      setErrorForAgent('')
    } catch (cause) {
      if (sequence === requestSequence.current) {
        setError(cause.message || 'Could not list sandbox files.')
        setErrorForAgent(sandboxId)
      }
    } finally {
      if (sequence === requestSequence.current) setLoadedAgent(sandboxId)
    }
  }, [sandboxId])

  useEffect(() => {
    if (!active || !sandboxId) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadFiles()
    })
    return () => {
      cancelled = true
      requestSequence.current += 1
    }
  }, [active, sandboxId, loadFiles])

  const loading = Boolean(active && sandboxId && loadedAgent !== sandboxId)
  const visibleFiles = sandboxId && filesForAgent === sandboxId ? files : []
  const visibleError = sandboxId && errorForAgent === sandboxId ? error : ''
  const visibleSelectedPath = sandboxId && selectedAgent === sandboxId ? selectedPath : ''

  async function selectFile(path) {
    const sequence = ++requestSequence.current
    setSelectedPath(path)
    setSelectedAgent(sandboxId)
    setContent('')
    setReadError('')
    setReading(true)
    try {
      const nextContent = await readSandboxFile(sandboxId, path)
      if (sequence !== requestSequence.current) return
      setContent(nextContent)
    } catch (cause) {
      if (sequence === requestSequence.current) setReadError(cause.message || 'Could not read this file.')
    } finally {
      if (sequence === requestSequence.current) setReading(false)
    }
  }

  function toggleFolder(path) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  return (
    <div className="code-explorer">
      <aside className="file-explorer" aria-label="Sandbox files">
        <div className="file-explorer-heading">
          <span>Explorer</span>
          <button className="icon-button file-refresh-button" type="button" onClick={loadFiles} disabled={!sandboxId || loading} aria-label="Refresh file list" title="Refresh files">↻</button>
        </div>
        <div className="file-tree" role="tree" aria-label="Project file tree">
          {!sandboxId && <p className="file-tree-message">Files appear here when a sandbox ID is entered.</p>}
          {loading && <p className="file-tree-message">Loading files…</p>}
          {visibleError && <p className="file-tree-error" role="alert">{visibleError}</p>}
          {!loading && !visibleError && sandboxId && visibleFiles.length === 0 && <p className="file-tree-message">No files were returned.</p>}
          {visibleFiles.length > 0 && [...tree.children.values()].sort((left, right) => left.name.localeCompare(right.name)).map((node) => (
            <FileTreeNode
              key={node.path}
              node={node}
              depth={0}
              selectedPath={selectedPath}
              expanded={expanded}
              onToggle={toggleFolder}
              onSelect={selectFile}
            />
          ))}
        </div>
      </aside>
      <section className="file-viewer" aria-label="Read-only file viewer">
        <div className="file-viewer-heading">
          <span>{visibleSelectedPath || 'No file selected'}</span>
          {visibleSelectedPath && <span className="read-only-badge">Read only</span>}
        </div>
        <div className="file-viewer-content">
          {!visibleSelectedPath && <div className="file-viewer-empty">Select a file to inspect</div>}
          {visibleSelectedPath && reading && <div className="file-viewer-empty">Reading file…</div>}
          {visibleSelectedPath && readError && <p className="file-tree-error" role="alert">{readError}</p>}
          {visibleSelectedPath && !reading && !readError && (
            <pre className="read-only-code" tabIndex="0" aria-label={`Read-only contents of ${selectedPath}`}>
              {content.split('\n').map((line, index) => (
                <span className="code-line" key={`${selectedPath}-${index}`}><span className="line-number" aria-hidden="true">{index + 1}</span><span>{line || ' '}</span></span>
              ))}
            </pre>
          )}
        </div>
      </section>
    </div>
  )
}
