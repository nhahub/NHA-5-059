'use client';

import Link from 'next/link';
import styles from './FlairButton.module.css';

export default function FlairButton(props) {
  const { children, className, href, ...rest } = props;
  const cls = [styles.button, className].filter(Boolean).join(' ');
  const content = <span className={styles.label}>{children}</span>;

  if (typeof href === 'string') {
    if (href.startsWith('/')) {
      return (
        <Link href={href} className={cls} {...rest}>
          {content}
        </Link>
      );
    }
    return (
      <a href={href} className={cls} {...rest}>
        {content}
      </a>
    );
  }

  return (
    <button className={cls} {...rest}>
      {content}
    </button>
  );
}
