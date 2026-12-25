import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

// Prevent transient async media, network, or WebGL rejections from destabilizing active sessions
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason ?? '');
    const lower = msg.toLowerCase();
    if (
      lower.includes('aborterror') ||
      lower.includes('notallowederror') ||
      lower.includes('quota') ||
      lower.includes('rate exceeded') ||
      lower.includes('rate limit') ||
      lower.includes('resource-exhausted') ||
      lower.includes('play()') ||
      lower.includes('asset load timeout') ||
      lower.includes('resizeobserver') ||
      lower.includes('network')
    ) {
      event.preventDefault();
    }
    console.warn('Handled background rejection:', reason);
  });

  window.addEventListener('error', (event) => {
    const msg = String(event.message || '').toLowerCase();
    if (msg.includes('resizeobserver loop') || msg.includes('script error')) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
