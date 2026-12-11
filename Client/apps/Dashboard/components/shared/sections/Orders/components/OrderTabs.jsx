import { TABS } from '../constants';


export default function OrderTabs({ tab, onChange, counts, s }) {
  return (
    <div className="so-tabs" role="tablist">
      {TABS.map((t) => (
        <button key={t} type="button" role="tab" aria-selected={tab === t} className={`so-tab ${tab === t ? 'so-tabOn' : ''}`} onClick={() => onChange(t)}>
          {s(`tab_${t}`)}
          <span className="so-count">{counts[t]}</span>
        </button>
      ))}
    </div>
  );
}
