'use client';

import { useState } from 'react';
import { createTranslator } from '@bikia/i18n/dictionaries';
import Icon from '../icons';
import './delivery.css';

const STEPS = { delivery: ['confirmed', 'preparing', 'out', 'delivered'], pickup: ['confirmed', 'preparing', 'ready', 'collected'] };
const STEP_ICON = { confirmed: 'check', preparing: 'box', out: 'truck', delivered: 'flag', ready: 'store', collected: 'flag' };
const FILTERS = ['all', 'delivery', 'pickup', 'issue'];
const STATUSES = [['pending', 'clock'], ['progress', 'truck'], ['done', 'check'], ['issue', 'alert']];

export default function DeliveryPickup({ lang = 'en' }) {
  const { s, dir } = createTranslator(lang, 'deliv');
  const [mode, setMode] = useState('delivery');
  const [filter, setFilter] = useState('all');

  return (
    <div className="dp-root" dir={dir}>
      <div className="dp-topBar">
        <p className="dp-intro">{s('subtitle')}</p>
        <div className="dp-modeSwitch" role="radiogroup" aria-label={s('mode')}>
          {['delivery', 'pickup'].map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className={`dp-switchBtn ${mode === m ? 'dp-switchBtnOn' : ''}`} onClick={() => setMode(m)}>
              <Icon name={m === 'delivery' ? 'truck' : 'store'} size={16} />
              <span>{s(m)}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="dp-card" aria-labelledby="dp-track">
        <header className="dp-cardHead">
          <div>
            <h2 id="dp-track" className="dp-cardTitle">{s('trackTitle')}</h2>
            <p className="dp-cardSub">{s('trackSub')}</p>
          </div>
          <span className="dp-chip dp-chipInfo"><Icon name={mode === 'delivery' ? 'truck' : 'store'} size={15} />{s(mode)}</span>
        </header>
        <ol className="dp-stepsHorizontal">
          {STEPS[mode].map((step, index) => (
            <li key={step} className="dp-stepItem">
              <div className="dp-stepDotWrap">
                <span className="dp-dot"><Icon name={STEP_ICON[step]} size={16} /></span>
                <span className="dp-stepNum">{index + 1}</span>
              </div>
              <span className="dp-stepLabel">{s(`step_${step}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="dp-card dp-summaryGrid" aria-labelledby="dp-sum">
        <div>
          <h2 id="dp-sum" className="dp-cardTitle">{s('summaryTitle')}</h2>
          <dl className="dp-summary">
            <div><dt><Icon name={mode === 'delivery' ? 'truck' : 'store'} size={16} />{s('sumMethod')}</dt><dd>{s(mode)}</dd></div>
            <div><dt><Icon name="pin" size={16} />{s('sumLocation')}</dt><dd className="dp-muted">{s('notSet')}</dd></div>
            <div><dt><Icon name="phone" size={16} />{s('sumContact')}</dt><dd className="dp-muted">{s('notSet')}</dd></div>
          </dl>
        </div>
        <div>
          <h3 className="dp-legendTitle">{s('legendTitle')}</h3>
          <ul className="dp-legend">
            {STATUSES.map(([key, icon]) => (
              <li key={key} className={`dp-chip dp-chip_${key}`}><Icon name={icon} size={14} />{s(`st_${key}`)}</li>
            ))}
          </ul>
          <div className="dp-hint">
            <Icon name="info" size={18} />
            <div>
              <strong>{s('noSelection')}</strong>
              <span>{s('noSelectionText')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="dp-card" aria-labelledby="dp-list">
        <header className="dp-cardHead">
          <div>
            <h2 id="dp-list" className="dp-cardTitle">{s('listTitle')}</h2>
            <p className="dp-cardSub">{s('listSub')}</p>
          </div>
          <div className="dp-filters" role="tablist" aria-label={s('listTitle')}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className={`dp-filter ${filter === f ? 'dp-filterOn' : ''}`} onClick={() => setFilter(f)}>
                {s(`filter_${f}`)}
              </button>
            ))}
          </div>
        </header>
        <div className="dp-tableWrap">
          <div className="dp-thead" role="row">
            {['order', 'type', 'destination', 'status', 'updated'].map((c) => <span key={c} role="columnheader">{s(`col_${c}`)}</span>)}
          </div>
          <div className="dp-empty">
            <span className="dp-emptyIcon"><Icon name="truck" size={30} /></span>
            <strong>{s('emptyTitle')}</strong>
            <span>{s('emptyText')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
