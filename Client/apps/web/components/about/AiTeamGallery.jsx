'use client';

import FlairButton from '@bikia/ui/FlairButton';
import { BlurFade } from './BlurFade';
import s from './AboutPage.module.css';

function AiMemberCard({ slide, idx, onSelectMember }) {
  return (
    <BlurFade key={slide.id} className={s.aiCardWrap} delay={0.12 + idx * 0.08} yOffset={18} blur="10px" inView>
      <article className={s.aiCard}>
        <div className={s.aiPhotoWrap} onClick={() => onSelectMember?.(slide)}>
          <img className={s.aiPhoto} src={slide.src} alt={slide.name || ''} />
          <span className={s.aiBadge}>
            <span className={s.aiBadgeDot} aria-hidden />
            AI
          </span>
          <div className={s.aiPhotoOverlay} aria-hidden />
        </div>

        <div className={s.aiCaption}>
          <div className={s.aiMemberMeta}>
            <span className={s.aiMemberName}>{slide.name}</span>
            <span className={s.aiMemberRole}>{slide.role}</span>
          </div>
          <FlairButton type="button" className={s.teamFlairBtn} onClick={() => onSelectMember?.(slide)}>
            {slide.ctaLabel}
          </FlairButton>
        </div>
      </article>
    </BlurFade>
  );
}

export default function AiTeamGallery({ slides = [], onSelectMember }) {
  const topRow = slides.slice(0, 2);
  const bottomRow = slides.slice(2);

  return (
    <div className={s.aiTeamRows}>
      {topRow.length > 0 && (
        <div className={s.aiRowTop}>
          {topRow.map((slide, idx) => (
            <AiMemberCard key={slide.id} slide={slide} idx={idx} onSelectMember={onSelectMember} />
          ))}
        </div>
      )}

      {bottomRow.length > 0 && (
        <div className={s.aiRowBottom}>
          {bottomRow.map((slide, idx) => (
            <AiMemberCard key={slide.id} slide={slide} idx={idx + topRow.length} onSelectMember={onSelectMember} />
          ))}
        </div>
      )}
    </div>
  );
}
