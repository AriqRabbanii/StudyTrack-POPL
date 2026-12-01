import { useAIChat } from '../../hooks/useAIChat';
import AIAssistantView from './AIAssistantView';

export default function AIAssistantContainer() {
  const chat = useAIChat();

  return (
    <AIAssistantView
      sessions={chat.sessions}
      activeSession={chat.activeSession}
      isStreaming={chat.isStreaming}
      error={chat.error}
      aiStatus={chat.aiStatus}
      contextSnapshot={chat.contextSnapshot}
      onNewChat={chat.createNewChat}
      onSelectSession={chat.selectSession}
      onRenameSession={chat.renameSession}
      onDeleteSession={chat.deleteSession}
      onSend={chat.sendMessage}
      onStop={chat.stopStreaming}
      onClearError={chat.clearError}
    />
  );
}
