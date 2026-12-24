import { Button, ButtonRail, InputTextView, TextColor } from '@wearables-ui-toolkit/mrbd'
import Text from '../components/Text.jsx'

export default function AssistantPage({
  announcement,
  draft,
  setDraft,
  sending,
  sendMessage,
  recorderRef,
  stopVoice,
  startVoiceInput,
  speechEnabled,
  setSpeechEnabled,
  stopAssistant,
  testSpeechPlayback,
  voiceStatus,
  researchStatus,
  researchSources,
  runResearch,
  reminderStatus,
  setReminder,
}) {
  return (
    <section className="assistant-mode" aria-label="JARVIS voice and AI controls">
      <div className="assistant-live-info" role="status" aria-live="polite">
        <Text color={TextColor.SECONDARY}>{announcement}</Text>
        <Text color={TextColor.SECONDARY}>{voiceStatus}</Text>
        <Text color={TextColor.SECONDARY}>{researchStatus}</Text>
        <Text color={TextColor.SECONDARY}>{reminderStatus}</Text>
      </div>
      {researchSources.length > 0 && (
        <div className="research-sources" aria-label="Web research sources">
          <Text color={TextColor.ACCENT}>SOURCES</Text>
          {researchSources.map((source) => (
            <div key={source.url}>
              <Text color={TextColor.SECONDARY}>{source.title} · {source.url}</Text>
            </div>
          ))}
        </div>
      )}
      <div className="assistant-dock">
        <InputTextView
          text={draft}
          hint="Ask JARVIS or describe a reminder"
          actionLabel={sending ? 'Working' : 'Ask'}
          onTextChange={setDraft}
          onSend={sendMessage}
          showLoader={sending}
          loadingLabel="JARVIS is working"
          inputProps={{ 'aria-label': 'Message for JARVIS', maxLength: 4000 }}
        />
        <ButtonRail>
          <Button
            title={recorderRef.current?.state === 'recording' ? 'Stop voice input' : 'Start voice input'}
            onClick={() => recorderRef.current?.state === 'recording' ? stopVoice(false) : void startVoiceInput()}
          />
          <Button title="Stop JARVIS" onClick={stopAssistant} />
          <Button title="Test generated audio" onClick={testSpeechPlayback} />
        </ButtonRail>
        <ButtonRail>
          <Button
            title={speechEnabled ? 'Mute responses' : 'Speak responses'}
            onClick={() => setSpeechEnabled((enabled) => !enabled)}
          />
          <Button title="Research web" onClick={() => void runResearch(draft)} disabled={sending} />
          <Button title="Set reminder" onClick={() => void setReminder(draft)} />
        </ButtonRail>
      </div>
    </section>
  )
}
