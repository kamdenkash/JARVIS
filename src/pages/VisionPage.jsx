import { Button, ButtonRail, ScrollView, TextColor, TextStyle } from '@wearables-ui-toolkit/mrbd'
import Text from '../components/Text.jsx'

export default function VisionPage({ cameraStream, videoRef, cameraStatus, visionBusy, visionResult, startCamera, stopCamera, recognizeObject }) {
  return (
    <div className="page-shell">
      <ScrollView insetForHeader ariaLabel="JARVIS camera and object recognition">
        <section className="page-content">
        <Text as="h1" style={TextStyle.HEADING1} color={TextColor.ACCENT}>VISION</Text>
        <Text color={TextColor.SECONDARY}>
          The camera starts only when requested. One still frame is sent when you choose Recognize object.
        </Text>
        {cameraStream && <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" className="camera-preview" />}
        <div className="status-callout" role="status" aria-live="polite"><Text>{cameraStatus}</Text></div>
        {visionResult && (
          <div className="result-block">
            <Text style={TextStyle.HEADING2} color={TextColor.ACCENT} as="h2">Recognition</Text>
            <Text>{visionResult}</Text>
          </div>
        )}
        <Text color={TextColor.SECONDARY}>Images are sent to OpenAI only when you request recognition and are not stored by JARVIS.</Text>
        <Text color={TextColor.SECONDARY}>Provider retention follows your API account policy.</Text>
        <Text color={TextColor.SECONDARY}>Glasses capture requires verified Developer Mode and Meta capability approval for production.</Text>
        </section>
      </ScrollView>
      <div className="action-dock">
        <ButtonRail>
          <Button
            title={cameraStream ? 'Stop camera' : 'Start camera'}
            onClick={() => cameraStream ? stopCamera() : void startCamera()}
          />
          <Button
            title={visionBusy ? 'Recognizing' : 'Recognize object'}
            onClick={() => void recognizeObject()}
            disabled={!cameraStream || visionBusy}
          />
        </ButtonRail>
      </div>
    </div>
  )
}
