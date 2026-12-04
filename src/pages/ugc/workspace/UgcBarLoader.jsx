/*
From Uiverse.io by Nawsome - https://uiverse.io/Nawsome/spicy-wolverine-85
MIT License, Copyright (c) Nawsome
*/
import './ugcBarLoader.css';

export default function UgcBarLoader({ label = 'Loading', overlay = false }) {
  return (
    <div className={`ugc-bar-loader-screen${overlay ? ' is-overlay' : ''}`} role="status" aria-live="polite">
      <div className="ugc-bar-loader" aria-hidden="true">
        <div className="ugc-bar-loader__bar" />
        <div className="ugc-bar-loader__bar" />
        <div className="ugc-bar-loader__bar" />
        <div className="ugc-bar-loader__bar" />
        <div className="ugc-bar-loader__bar" />
        <div className="ugc-bar-loader__ball" />
      </div>
      <span className="ugc-bar-loader-status">{label}</span>
    </div>
  );
}
