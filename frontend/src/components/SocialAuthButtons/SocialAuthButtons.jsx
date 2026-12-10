import { beginOAuth } from '../../services/auth.js';

export default function SocialAuthButtons({ disabled = false, disabledReason = '', termsVersion, adultConfirmed = false, privacyNoticeVersion }) {
  return (
    <>
      <div className="or" aria-hidden="true">
        <span>o continúa con</span>
      </div>

      <div className="socials">
        <button className="btn btn-outline social-auth-button" type="button" disabled={disabled} onClick={() => beginOAuth('google', { termsVersion, adultConfirmed, privacyNoticeVersion })}>
          <GoogleMark />
          <span>Continuar con Google</span>
        </button>
        <button className="btn btn-outline social-auth-button" type="button" disabled={disabled} onClick={() => beginOAuth('microsoft', { termsVersion, adultConfirmed, privacyNoticeVersion })}>
          <MicrosoftMark />
          <span>Continuar con Microsoft</span>
        </button>
      </div>
      {disabledReason && <p className="social-auth-reason" role="status">{disabledReason}</p>}
    </>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
      <path fill="#F25022" d="M2 2h9v9H2z" />
      <path fill="#7FBA00" d="M13 2h9v9h-9z" />
      <path fill="#00A4EF" d="M2 13h9v9H2z" />
      <path fill="#FFB900" d="M13 13h9v9h-9z" />
    </svg>
  );
}
