import { SKINS, skinOf } from '../skins';
import { t } from '../strings';

/** The look of the test, as small pictures drawn in each skin's own colours. */
export function SkinPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const chosen = skinOf(value).id;
  return (
    <fieldset class="skins">
      <legend>{t.skins.title}</legend>
      {SKINS.map(s => (
        <label key={s.id} class={chosen === s.id ? 'on' : ''}>
          <input type="radio" name="skin" checked={chosen === s.id} onChange={() => onChange(s.id)} />
          <span class={`skin-mini skin-${s.id}`} aria-hidden="true">
            <i />
            <i />
            <i class="picked" />
            <i />
          </span>
          <span class="skin-words">
            <b>{t.skins.names[s.id]}</b>
            <span>{t.skins.help[s.id]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
