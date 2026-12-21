import { render } from 'preact';
import { App } from './App';
// Urdu font: only downloaded when a question actually contains Urdu/Arabic letters (unicode-range).
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import '@fontsource/noto-nastaliq-urdu/arabic-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './tokens.css';
import './styles.css';

render(<App />, document.getElementById('app')!);
