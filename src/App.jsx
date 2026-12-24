import { useEffect, useState } from 'react'
import { App as WearablesApp, Button, ButtonRail, TextColor } from '@wearables-ui-toolkit/mrbd'
import AssistantPage from './pages/AssistantPage.jsx'
import VisionPage from './pages/VisionPage.jsx'
import NavigationPage from './pages/NavigationPage.jsx'
import DiagnosticsPage from './pages/DiagnosticsPage.jsx'
import Text from './components/Text.jsx'
import useJarvisController from './useJarvisController.js'

const MODES = ['HOME', 'SCAN', 'NAV', 'INFO']

function currentDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function App() {
  const jarvis = useJarvisController()
  const [now, setNow] = useState(() => new Date())
  const latestAnswer = [...jarvis.messages].reverse().find((message) => message.role === 'assistant')
  const phase = jarvis.sending
    ? 'thinking'
    : jarvis.voiceStatus.startsWith('Recording')
      ? 'listening'
      : jarvis.speechStatus === 'SPEAKING'
        ? 'speaking'
        : jarvis.speechStatus === 'GENERATING AUDIO'
          ? 'thinking'
          : 'standby'

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <WearablesApp>
      <main className="jarvis-app">
        <div className="hud-shell">
          <header className="topbar">
            <span className="brand">J.A.R.V.I.S.</span>
            <span className="online">● WEB APP · {phase.toUpperCase()}</span>
          </header>
          <div className="hud-line" aria-hidden="true" />
          <div className="hud-date">{currentDate(now)}</div>

          <section className={`reactor ${phase}`} aria-label={`JARVIS is ${phase}`}>
            <div className="reactor-ring reactor-ring-outer" aria-hidden="true" />
            <div className="reactor-ring reactor-ring-middle" aria-hidden="true" />
            <div className="reactor-ring reactor-ring-inner" aria-hidden="true" />
            <div className="reactor-center">
              <h1>JARVIS</h1>
              <p className="reactor-phase">{phase.toUpperCase()}</p>
              <p className="reactor-answer" aria-live="polite">
                {latestAnswer?.content || (phase === 'listening' ? 'I’m listening, sir.' : 'At your service, sir.')}
              </p>
            </div>
          </section>

          <section className="hud-panels" aria-label="Live system information">
            <div className="hud-panel">
              <span className="hud-label">LOCAL TIME</span>
              <span className="hud-value">{now.toLocaleTimeString()}</span>
            </div>
            <div className="hud-panel">
              <span className="hud-label">ACTIVE MODE</span>
              <span className="hud-value">{MODES[jarvis.pageIndex]}</span>
            </div>
            <div className="hud-panel">
              <span className="hud-label">LOCATION</span>
              <span className="hud-value compact">{jarvis.locationStatus}</span>
            </div>
            <div className="hud-panel">
              <span className="hud-label">COMPASS</span>
              <span className="hud-value compact">{jarvis.compassStatus}</span>
            </div>
          </section>

          <section className="hud-capabilities" aria-label="Device capabilities">
            <div><span className="hud-label">CAMERA</span><span>{jarvis.cameraStatus}</span></div>
            <div><span className="hud-label">MICROPHONE</span><span>{jarvis.voiceStatus}</span></div>
          </section>

          <section className="mode-content" aria-label={`${MODES[jarvis.pageIndex]} controls`}>
            {jarvis.pageIndex === 0 && (
              <AssistantPage
                announcement={jarvis.announcement}
                draft={jarvis.draft}
                setDraft={jarvis.setDraft}
                sending={jarvis.sending}
                sendMessage={jarvis.sendMessage}
                recorderRef={jarvis.recorderRef}
                stopVoice={jarvis.stopVoice}
                startVoiceInput={jarvis.startVoiceInput}
                speechEnabled={jarvis.speechEnabled}
                setSpeechEnabled={jarvis.setSpeechEnabled}
                stopAssistant={jarvis.stopAssistant}
                testSpeechPlayback={jarvis.testSpeechPlayback}
                voiceStatus={jarvis.voiceStatus}
                researchStatus={jarvis.researchStatus}
                researchSources={jarvis.researchSources}
                runResearch={jarvis.runResearch}
                reminderStatus={jarvis.reminderStatus}
                setReminder={jarvis.setReminder}
              />
            )}
            {jarvis.pageIndex === 1 && (
              <VisionPage
                cameraStream={jarvis.cameraStream}
                videoRef={jarvis.videoRef}
                cameraStatus={jarvis.cameraStatus}
                visionBusy={jarvis.visionBusy}
                visionResult={jarvis.visionResult}
                startCamera={jarvis.startCamera}
                stopCamera={jarvis.stopCamera}
                recognizeObject={jarvis.recognizeObject}
              />
            )}
            {jarvis.pageIndex === 2 && (
              <NavigationPage
                location={jarvis.location}
                locationStatus={jarvis.locationStatus}
                locationWatchRef={jarvis.locationWatchRef}
                compassStatus={jarvis.compassStatus}
                compassActive={jarvis.compassActive}
                startLocation={jarvis.startLocation}
                startCompass={jarvis.startCompass}
                stopNavigationSensors={jarvis.stopNavigationSensors}
                weather={jarvis.weather}
                weatherStatus={jarvis.weatherStatus}
                destinationQuery={jarvis.destinationQuery}
                setDestinationQuery={jarvis.setDestinationQuery}
                searchDestinations={jarvis.searchDestinations}
                destinationStatus={jarvis.destinationStatus}
                destinations={jarvis.destinations}
                getDirections={jarvis.getDirections}
                route={jarvis.route}
                routeStepIndex={jarvis.routeStepIndex}
              />
            )}
            {jarvis.pageIndex === 3 && (
              <DiagnosticsPage
                runDiagnostics={jarvis.runDiagnostics}
                backendStatus={jarvis.backendStatus}
                mapsBackendStatus={jarvis.mapsBackendStatus}
                webMcpStatus={jarvis.webMcpStatus}
                diagnostics={jarvis.diagnostics}
              />
            )}
          </section>

          <nav className="hud-controls" aria-label="Neural Band JARVIS modes">
            <ButtonRail>
              {MODES.map((mode, index) => (
                <Button key={mode} title={mode} onClick={() => jarvis.setPageIndex(index)} />
              ))}
            </ButtonRail>
          </nav>
          <div className="hud-feedback" role="status" aria-live="polite">
            <Text color={TextColor.SECONDARY}>{jarvis.announcement}</Text>
          </div>
        </div>
      </main>
    </WearablesApp>
  )
}
