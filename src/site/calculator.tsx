// A calculator on its own public page (/calculators/…/). The same calculator is in the app at #/aggregate/….
import './page';
import { render } from 'preact';
import { formulaById, isConfirmed } from '../lib/aggregate';
import { Calculator } from '../pages/Aggregate';

const box = document.getElementById('calculator');
const f = formulaById(box?.dataset.id);
if (box && f && isConfirmed(f)) render(<Calculator f={f} />, box);
