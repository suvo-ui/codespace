import { useEffect, useRef } from 'react'
import '@xterm/xterm/css/xterm.css'

export default function TerminalDock({
  output,
  onTerminalData,
  sendError,
  onTerminalResize,
  connectedSandboxId,
  connectionStatus,
  collapsed = false,
  onToggleCollapse,
}) {
  const hostRef = useRef(null)
  const terminalRef = useRef(null)
  const inputHandlerRef = useRef(onTerminalData)
  const resizeHandlerRef = useRef(onTerminalResize)
  const previousOutputRef = useRef('')
  const outputRef = useRef(output)
  const connectionStatusRef = useRef(connectionStatus)

  useEffect(() => {
    inputHandlerRef.current = onTerminalData
  }, [onTerminalData])

  useEffect(() => {
    resizeHandlerRef.current = onTerminalResize
  }, [onTerminalResize])

  useEffect(() => {
    outputRef.current = output
  }, [output])

  useEffect(() => {
    if (collapsed || !hostRef.current) return undefined
    let cancelled = false
    let terminal = null
    let inputSubscription = null
    let resizeObserver = null

    import('@xterm/xterm').then(({ Terminal }) => {
      if (cancelled || !hostRef.current) return
      const fontSize = 13
      const lineHeight = 1.35
      terminal = new Terminal({
      cols: 80,
      rows: 30,
      cursorBlink: true,
      convertEol: false,
      disableStdin: connectionStatusRef.current !== 'connected',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace',
      fontSize,
      lineHeight,
      scrollback: 3000,
      theme: {
        background: '#141518',
        foreground: '#d1d5df',
        cursor: '#4f78e8',
        selectionBackground: 'rgba(79, 120, 232, 0.32)',
        black: '#141518',
        brightBlack: '#747987',
        blue: '#4f78e8',
        brightBlue: '#83a2ff',
        green: '#4cc38a',
        brightGreen: '#67d9a0',
        red: '#ef6464',
        brightRed: '#ff8585',
        yellow: '#d7b65c',
        brightYellow: '#f0d37a',
      },
      })

      terminal.open(hostRef.current)
      terminalRef.current = terminal
      previousOutputRef.current = outputRef.current
      if (outputRef.current) terminal.write(outputRef.current)
      inputSubscription = terminal.onData((data) => inputHandlerRef.current?.(data))

      const fitTerminal = () => {
        const host = hostRef.current
        if (!host || !terminal) return

        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (!context) return
        context.font = `${fontSize}px "JetBrains Mono", monospace`
        const cellWidth = Math.max(context.measureText('W').width, 1)
        const columns = Math.max(20, Math.floor(host.clientWidth / cellWidth))
        const rows = Math.max(5, Math.floor(host.clientHeight / (fontSize * lineHeight)))
        if (columns === terminal.cols && rows === terminal.rows) return

        terminal.resize(columns, rows)
        resizeHandlerRef.current?.({ cols: columns, rows })
      }

      fitTerminal()
      resizeObserver = new ResizeObserver(fitTerminal)
      resizeObserver.observe(hostRef.current)
    })

    return () => {
      cancelled = true
      resizeObserver?.disconnect()
      inputSubscription?.dispose()
      terminal?.dispose()
      if (terminalRef.current === terminal) terminalRef.current = null
      previousOutputRef.current = ''
    }
  }, [collapsed])

  useEffect(() => {
    connectionStatusRef.current = connectionStatus
    if (terminalRef.current) terminalRef.current.options.disableStdin = connectionStatus !== 'connected'
  }, [connectionStatus, collapsed])

  useEffect(() => {
    const terminal = terminalRef.current
    if (!terminal || collapsed) return

    const previous = previousOutputRef.current
    if (output.startsWith(previous)) {
      const newOutput = output.slice(previous.length)
      if (newOutput) terminal.write(newOutput)
    } else {
      terminal.reset()
      if (output) terminal.write(output)
    }
    previousOutputRef.current = output
  }, [output, collapsed])

  const targetLabel = connectionStatus === 'connected'
    ? `Connected · ${connectedSandboxId}`
    : connectionStatus === 'connecting'
      ? 'Connecting to sandbox…'
      : 'Disconnected'

  return (
    <section className={`terminal-dock${collapsed ? ' is-collapsed' : ''}`} aria-label="Sandbox terminal">
      <div className="terminal-header">
        <div className="terminal-header-main">
          <div className="terminal-tabs"><span className="terminal-tab">Terminal</span></div>
          {connectionStatus === 'connected' && (
            <code className="terminal-location" title="Sandbox working directory">/workspace</code>
          )}
        </div>
        <span className="terminal-target">{targetLabel}</span>
        <button className="icon-button terminal-collapse-button" type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'Expand terminal' : 'Collapse terminal'} title={collapsed ? 'Expand terminal' : 'Collapse terminal'}>
          {collapsed ? '⌃' : '⌄'}
        </button>
      </div>
      {!collapsed && <div className="terminal-content">
        <div className="terminal-viewport" ref={hostRef} aria-label="Interactive sandbox terminal" />
        {connectionStatus === 'connected' && !output && (
          <div className="terminal-ready-hint">Shell ready · enter a command</div>
        )}
        {connectionStatus !== 'connected' && !output && (
          <div className="terminal-empty-hint">Connect to a sandbox agent to use the terminal.</div>
        )}
        {sendError && <p className="terminal-error" role="alert">{sendError}</p>}
      </div>}
    </section>
  )
}
