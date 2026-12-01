import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import DemoApp from './demo/DemoApp.tsx';
import './index.css';

const root = createRoot(document.getElementById('root')!);
if (window.location.pathname === '/demo' || window.location.pathname.startsWith('/demo/')) {
  root.render(<DemoApp />);
} else {
  root.render(<App />);
}
