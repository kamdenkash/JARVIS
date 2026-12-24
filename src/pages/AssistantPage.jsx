import { Button, ButtonRail, InputTextView, ScrollView, TextColor, TextStyle } from '@wearables-ui-toolkit/mrbd'
import Text from '../components/Text.jsx'

export default function AssistantPage({
  messages,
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
  speechStatus,
  stopAssistant,
  voiceStatus,
}) {
  const orbState = sending
    ? 'thinking'
    : voiceStatus.startsWith('Recording')
      ? 'listening'
      : speechStatus === 'SPEAKING'
        ? 'speaking'
        : 'standby'

  return (
    <div className="page-shell">
      <ScrollView insetForHeader ariaLabel="JARVIS AI conversation">
        <section className="page-content">
        <Text as="h1" style={TextStyle.HEADING1} color={TextColor.ACCENT}>J.A.R.V.I.S.</Text>
        <div className={`jarvis-orb ${orbState}`} aria-hidden="true">
          <span />
        </div>
        <div className="assistant-phase" role="status" aria-live="polite">
          <Text as="p" style={TextStyle.LABEL} color={TextColor.ACCENT}>{orbState.toUpperCase()}</Text>
        </div>
        <Text color={TextColor.SECONDARY}>Secure AI conversation · local conversation history</Text>
        <div className="status-callout" role="status" aria-live="polite">
          <Text>{announcement}</Text>
        </div>
        <div className="message-list" aria-label="Conversation history">
          {messages.length === 0
            ? <Text color={TextColor.SECONDARY}>Ask a question to begin. Previous conversations are saved only in this browser.</Text>
            : messages.map((message, index) => (
                <div className={`message ${message.role}`} key={`${index}-${message.role}`}>
                  <Text style={TextStyle.LABEL} color={TextColor.SECONDARY} as="h2">
                    {message.role === 'user' ? 'YOU' : 'JARVIS'}
                  </Text>
                  <Text>{message.content}</Text>
                </div>
              ))}
        </div>
          <Text color={TextColor.SECONDARY}>{voiceStatus}</Text>
          <Text color={TextColor.SECONDARY}>Prompts and voice recordings go to OpenAI through the secure backend.</Text>
          <Text color={TextColor.SECONDARY}>History stays in this browser. Provider retention follows your API account policy.</Text>
        </section>
      </ScrollView>
      <div className="action-dock">
          <InputTextView
            text={draft}
            hint="Ask JARVIS"
            actionLabel={sending ? 'Sending' : 'Send'}
            onTextChange={setDraft}
            onSend={sendMessage}
            showLoader={sending}
            loadingLabel="JARVIS is responding"
            inputProps={{ 'aria-label': 'Message for JARVIS', maxLength: 4000 }}
          />
        <ButtonRail>
          <Button
            title={recorderRef.current?.state === 'recording' ? 'Stop voice input' : 'Start voice input'}
            onClick={() => recorderRef.current?.state === 'recording' ? stopVoice(false) : void startVoiceInput()}
          />
          <Button
            title={speechEnabled ? 'Mute spoken responses' : 'Speak responses'}
            onClick={() => setSpeechEnabled((enabled) => !enabled)}
          />
          <Button title="Stop JARVIS" onClick={stopAssistant} />
        </ButtonRail>
      </div>
    </div>
  )
}
