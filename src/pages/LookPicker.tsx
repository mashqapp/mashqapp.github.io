import { SKINS, skinOf } from '../skins';
import { t } from '../strings';
import { THEMES, themeOf } from '../themes';

interface Choice {
  id: string;
  name: string;
  help: string;
  /** Gives the small picture the colours it stands for. */
  mini: { class: string; 'data-look'?: string };
}

function Picker({ name, title, choices, chosen, onChange }: { name: string; title: string; choices: Choice[]; chosen: string; onChange: (id: string) => void }) {
  return (
    <fieldset class={'skins pick-' + name}>
      <legend>{title}</legend>
      {choices.map(c => (
        <label key={c.id} class={chosen === c.id ? 'on' : ''}>
          <input type="radio" name={name} checked={chosen === c.id} onChange={() => onChange(c.id)} />
          <span {...c.mini} aria-hidden="true">
            <i />
            <i />
            <i class="picked" />
            <i />
          </span>
          <span class="skin-words">
            <b>{c.name}</b>
            <span>{c.help}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** The theme of the whole site. */
export function ThemePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const choices = THEMES.map(id => ({ id, name: t.themes.names[id], help: t.themes.help[id], mini: { class: 'skin-mini', 'data-look': id } }));
  return <Picker name="look" title={t.themes.title} choices={choices} chosen={themeOf(value)} onChange={onChange} />;
}

/** The look of the test page only. */
export function SkinPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const choices = SKINS.map(({ id }) => ({ id, name: t.skins.names[id], help: t.skins.help[id], mini: { class: 'skin-mini ' + (id === 'default' ? 'same' : 'skin-' + id) } }));
  return <Picker name="skin" title={t.skins.title} choices={choices} chosen={skinOf(value).id} onChange={onChange} />;
}
