import { Button, ButtonRail, ScrollView, TextColor, TextStyle } from '@wearables-ui-toolkit/mrbd'
import Text from '../components/Text.jsx'

export default function DiagnosticsPage({ runDiagnostics, backendStatus, mapsBackendStatus, webMcpStatus, diagnostics }) {
  return (
    <div className="page-shell">
      <ScrollView insetForHeader ariaLabel="JARVIS hardware diagnostics">
        <section className="page-content">
        <Text as="h1" style={TextStyle.HEADING1} color={TextColor.ACCENT}>SYSTEM DIAGNOSTICS</Text>
        <Text color={TextColor.SECONDARY}>
          Read-only capability checks do not request camera, microphone, location, or motion permission.
        </Text>
        <div className="status-callout" role="status" aria-live="polite">
          <Text>AI · {backendStatus}</Text>
          <Text>Maps · {mapsBackendStatus}</Text>
          <Text>WebMCP · {webMcpStatus}</Text>
        </div>
        <div className="diagnostics-list">
          {(diagnostics || [
            ['Diagnostics', 'Select Run diagnostics to inspect browser and backend capabilities.'],
          ]).map(([name, value]) => (
            <div className="diagnostic-row" key={name}>
              <Text style={TextStyle.LABEL} color={TextColor.SECONDARY}>{name}</Text>
              <Text>{value}</Text>
            </div>
          ))}
        </div>
        <Text color={TextColor.SECONDARY}>
          The glasses host maps Neural Band directions to toolkit focus and pinch to activation. The official simulator maps arrow keys and Enter to those actions.
        </Text>
        </section>
      </ScrollView>
      <div className="action-dock">
        <ButtonRail>
          <Button title="Run diagnostics" onClick={() => void runDiagnostics()} />
        </ButtonRail>
      </div>
    </div>
  )
}
