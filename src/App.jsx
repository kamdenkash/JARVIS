import {
  App as WearablesApp,
  SubNavigationPager,
} from '@wearables-ui-toolkit/mrbd'
import cameraBadgeAIFilled from '@wearables-ui-toolkit/icons/svg/camerabadgeai__filled.svg'
import mapFilled from '@wearables-ui-toolkit/icons/svg/map__filled.svg'
import speechBubbleMessageFilled from '@wearables-ui-toolkit/icons/svg/speechbubblemessage__filled.svg'
import circleUserBadgeSettingsFilled from '@wearables-ui-toolkit/icons/svg/circleuserbadgesettings__filled.svg'
import AssistantPage from './pages/AssistantPage.jsx'
import VisionPage from './pages/VisionPage.jsx'
import NavigationPage from './pages/NavigationPage.jsx'
import DiagnosticsPage from './pages/DiagnosticsPage.jsx'
import useJarvisController from './useJarvisController.js'

const NAV_ITEMS = [
  { label: 'AI', icon: speechBubbleMessageFilled },
  { label: 'SCAN', icon: cameraBadgeAIFilled },
  { label: 'NAV', icon: mapFilled },
  { label: 'SYSTEM', icon: circleUserBadgeSettingsFilled },
]

export default function App() {
  const jarvis = useJarvisController()
  return (
    <WearablesApp>
      <main className="jarvis-app">
        <SubNavigationPager
          items={NAV_ITEMS}
          currentPageIndex={jarvis.pageIndex}
          onPageChange={jarvis.setPageIndex}
          ariaLabel="JARVIS sections"
        >
          <AssistantPage
            messages={jarvis.messages}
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
            speechStatus={jarvis.speechStatus}
            stopAssistant={jarvis.stopAssistant}
            voiceStatus={jarvis.voiceStatus}
          />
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
          <DiagnosticsPage
            runDiagnostics={jarvis.runDiagnostics}
            backendStatus={jarvis.backendStatus}
            mapsBackendStatus={jarvis.mapsBackendStatus}
            webMcpStatus={jarvis.webMcpStatus}
            diagnostics={jarvis.diagnostics}
          />
        </SubNavigationPager>
      </main>
    </WearablesApp>
  )
}
