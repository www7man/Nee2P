// nee2p-screens.jsx — six flow screens. Visuals lifted from the design prototype.
// Differences from the prototype:
//   • simulate buttons removed (the server drives transitions, not buttons)
//   • CreatedScreen has a Cancel button instead of the "simulate" button
//   • Chat typing indicator only shows when the actual peer is typing
//   • ChatScreen receives a goBack handler for the back arrow
//
// ─── Multi-agent ownership map (see .claude/agents/coordination/AGENTS.md §4) ───
//   keyboard-layout: outer <div> sizing (height: '100%'), flex column wiring,
//                    autoFocus policy, anything tied to soft-keyboard / visual
//                    viewport. Look for `// No useViewportHeight()` markers.
//   main-ux        : screen UX, copy, interaction flow, modals, sheets.
//   webrtc-calls   : ChatScreen call overlay / call modal / call sheet.
//   i18n           : wrapping user-facing strings in t('key'); never structural.
// Edit your zone only. For shared areas, leave a `// TODO <owner>:` and ping.

const { GradientMesh, Glass, GlassButton, Logo, StatusDot, HashDisplay, Icon, usePalette, useViewportHeight, LangToggle } = window;
const md5 = window.md5;

// ─────────────────────────────────────────────────────────────
function WelcomeScreen({ palette, onCreate, onJoin, onInfo,
                         savedRooms, onRestoreSaved,
                         connMode = 'relay', onChangeMode }) {
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;

  const [showCloneModal, setShowCloneModal] = React.useState(false);
  const [showModeSheet, setShowModeSheet] = React.useState(false);
  const [showFastFile, setShowFastFile] = React.useState(false);
  const [showFastNote, setShowFastNote] = React.useState(false);
  const [copiedStep, setCopiedStep] = React.useState(null);
  const [selectedOS, setSelectedOS] = React.useState('mac');
  const handleCopyCmd = (stepId, cmd) => {
    navigator.clipboard.writeText(cmd).catch(() => {});
    setCopiedStep(stepId);
    setTimeout(() => setCopiedStep(s => s === stepId ? null : s), 2200);
  };

  // Friendly-name helper for the saved-rooms card. Mirrors nee2p-app.jsx's
  // friendlyName(roomId, slot) via window.Nee2PSlotUtil — we don't import it
  // statically because nee2p-app.jsx loads AFTER this file.
  const savedRoomsList = Array.isArray(savedRooms) ? savedRooms : [];

  const modalOpen = showCloneModal || showModeSheet || showFastFile || showFastNote;
  React.useEffect(() => {
    if (!modalOpen) return;
    const opener = document.activeElement;
    const close = e => {
      if (e.key !== 'Escape') return;
      setShowCloneModal(false); setShowModeSheet(false);
      setShowFastFile(false); setShowFastNote(false);
    };
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('keydown', close);
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [modalOpen]);

  return (
    <div className="home">
      <div className="home-scroll" inert={modalOpen ? '' : undefined}>
        <div className="home-inner">
          <header className="home-top">
            <div className="brand">
              <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <circle cx="18" cy="18" r="11.4" fill="#a3b5ff" />
                <ellipse cx="18" cy="18" rx="18" ry="6" transform="rotate(-34 18 18)" stroke="#0b1023" strokeWidth="4" />
                <ellipse cx="18" cy="18" rx="18" ry="6" transform="rotate(-34 18 18)" stroke="#b9c7ff" strokeWidth="1.6" />
                <circle cx="27" cy="5.5" r="3" fill="#8ff1d6" stroke="#0b1023" strokeWidth="1.5" />
              </svg>
              <Logo size={11} palette={palette} />
            </div>
            <div className="home-options">
              <window.NeePrivacy.Open icon/>
              <ModePill currentMode={connMode} onClick={() => setShowModeSheet(true)} />
              <LangToggle />
            </div>
          </header>
          <main className="home-main">
            <ConnectOrb />
            <div className="home-actions">
              <div className="secure-mark">
                <Icon.Shield size={16} color="currentColor" />{t('welcome.encrypted')}
              </div>
              <h1>{t('welcome.home')}</h1>
              <p>{t(connMode === 'direct' ? 'welcome.direct' : 'welcome.subtitle')}</p>
              <button className="home-action primary" onClick={onCreate}>
                <Icon.Plus size={20} color="currentColor" />
                <span>{t('welcome.create')}</span><Icon.Arrow size={16} color="currentColor" />
              </button>
              <button className="home-action" onClick={onJoin}>
                <Icon.Key size={19} color="currentColor" />
                <span>{t('welcome.join')}</span><Icon.Arrow size={16} color="currentColor" />
              </button>
              <div className="utilities">
                <button onClick={() => setShowFastFile(true)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2v3h-2zM20 14h1v2M20 20h1v1h-1M14 21h2" />
                  </svg>
                  <span>{t('welcome.fastfile')}</span><small>{t('welcome.file_hint')}</small>
                </button>
                <button onClick={() => setShowFastNote(true)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M14 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9l-7 7zM14 21v-5a2 2 0 0 1 2-2h5M7 8h10M7 12h4"/>
                  </svg>
                  <span>{t('welcome.fastnote')}</span><small>{t('welcome.note_hint')}</small>
                </button>
              </div>
              {!!savedRoomsList.length && onRestoreSaved && connMode === 'relay' && (
                <div className="saved-rooms">
                  <small>{t('welcome.saved')}</small>
                  {savedRoomsList.map(r => <button key={r.roomId} onClick={() => onRestoreSaved(r.roomId)}>
                    {window.Nee2PSlotUtil.friendlyName(r.roomId, window.Nee2PSlotUtil.coerceSlot(r.slot))}
                    <Icon.Arrow size={14} color="currentColor" />
                  </button>)}
                </div>
              )}
            </div>
          </main>
          <footer className="home-footer">
            <button onClick={() => setShowCloneModal(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              {t('welcome.opensource')} <span>v{window.NEE2P_VERSION}</span>
            </button>
            <a href="trust.html">{t('welcome.security')}</a>
            <a href="updates.html">{t('welcome.updates')}</a>
          </footer>
        </div>
      </div>

      {/* ── Clone modal (bottom sheet) ── */}
      {showCloneModal && (
        <div onClick={() => setShowCloneModal(false)} style={{
          position: 'fixed', inset: 0, zIndex: 2000,
          background: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          padding: '0 10px 24px',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 440,
            background: 'var(--sheet)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
            borderRadius: 22,
            padding: '20px 18px 22px',
            overflowY: 'auto', maxHeight: '88vh',
          }}>

            {/* ── header ── */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2C6.48 2 2 6.48 2 12c0 4.42 2.87 8.17 6.84 9.49.5.09.68-.22.68-.48v-1.7C6.73 19.91 6.14 18 6.14 18c-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.58 9.58 0 0 1 12 7.8c.85 0 1.71.11 2.51.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10.01 10.01 0 0 0 22 12c0-5.52-4.48-10-10-10z" fill="rgba(255,255,255,0.7)"/>
                </svg>
                <span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.9)', letterSpacing: -0.3 }}>
                  {t('welcome.opensource')}
                </span>
              </div>
              <button onClick={() => setShowCloneModal(false)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'rgba(255,255,255,0.3)', fontSize: 18, lineHeight: 1, padding: '2px 6px',
              }}>✕</button>
            </div>

            {/* ── зачем ── */}
            <div style={{
              fontSize: 9.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.28)', fontFamily: 'var(--ff-mono)', marginBottom: 10,
            }}>{t('clone.section.why')}</div>
            {[
              { icon: '🔍', title: t('clone.why.verify.title'),     desc: t('clone.why.verify.desc') },
              { icon: '🖥',  title: t('clone.why.selfhost.title'),   desc: t('clone.why.selfhost.desc') },
              { icon: '🤝', title: t('clone.why.contribute.title'), desc: t('clone.why.contribute.desc') },
            ].map(({ icon, title, desc }) => (
              <div key={title} style={{ display: 'flex', gap: 11, marginBottom: 11, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 16, lineHeight: 1.25, flexShrink: 0, marginTop: 1 }}>{icon}</span>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,0.8)', marginBottom: 2, letterSpacing: -0.2 }}>{title}</div>
                  <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.38)', lineHeight: 1.5, fontWeight: 300 }}>{desc}</div>
                </div>
              </div>
            ))}

            {/* divider */}
            <div style={{ height: 0.5, background: 'rgba(255,255,255,0.07)', margin: '14px 0 14px' }} />

            {/* ── быстрый запуск ── */}
            <div style={{
              fontSize: 9.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.28)', fontFamily: 'var(--ff-mono)', marginBottom: 10,
            }}>{t('clone.section.quickstart')}</div>

            {/* OS tabs */}
            {(() => {
              const osList = [
                { id: 'mac',    label: ' macOS' },
                { id: 'linux',  label: ' Linux' },
                { id: 'win',    label: ' Windows' },
                { id: 'docker', label: ' Docker' },
              ];
              const osSteps = {
                mac: [
                  { id: 1, label: t('clone.step.clone'),    cmd: 'git clone https://github.com/www7man/Nee2P.git', copy: true },
                  { id: 2, label: t('clone.step.install'), cmd: 'cd Nee2P && npm install',                       copy: true },
                  { id: 3, label: t('clone.step.run'),     cmd: 'HOST=127.0.0.1 node server.js',                                copy: true },
                  { id: 4, label: t('clone.step.open'),    cmd: 'http://localhost:8787/',                        copy: false, isUrl: true },
                ],
                linux: [
                  { id: 1, label: t('clone.step.clone'),   cmd: 'git clone https://github.com/www7man/Nee2P.git', copy: true },
                  { id: 2, label: t('clone.step.install'), cmd: 'cd Nee2P && npm install',                       copy: true },
                  { id: 3, label: t('clone.step.run'),     cmd: 'HOST=127.0.0.1 node server.js',                                copy: true },
                  { id: 4, label: t('clone.step.open'),    cmd: 'http://localhost:8787/',                        copy: false, isUrl: true },
                ],
                win: [
                  { id: 1, label: t('clone.step.clone'),   cmd: 'git clone https://github.com/www7man/Nee2P.git', copy: true },
                  { id: 2, label: t('clone.step.install'), cmd: 'cd Nee2P; npm install',                         copy: true },
                  { id: 3, label: t('clone.step.run'),     cmd: "$env:HOST='127.0.0.1'; node server.js",                                copy: true },
                  { id: 4, label: t('clone.step.open'),    cmd: 'http://localhost:8787/',                        copy: false, isUrl: true },
                ],
                docker: [
                  { id: 1, label: t('clone.step.clone'),   cmd: 'git clone https://github.com/www7man/Nee2P.git', copy: true },
                  { id: 2, label: t('clone.step.run'),     cmd: 'cd Nee2P && docker compose up',                 copy: true },
                  { id: 3, label: t('clone.step.open'),    cmd: 'http://localhost:8787/',                        copy: false, isUrl: true },
                ],
              };
              const steps = osSteps[selectedOS] || osSteps.mac;
              return (
                <div>
                  {/* tab row */}
                  <div style={{ display: 'flex', gap: 5, marginBottom: 12 }}>
                    {osList.map(os => (
                      <button key={os.id} onClick={() => setSelectedOS(os.id)} style={{
                        flex: 1, padding: '6px 4px', borderRadius: 8, border: 'none',
                        cursor: 'pointer', fontSize: 10.5, fontWeight: 600,
                        letterSpacing: 0.2, whiteSpace: 'nowrap',
                        transition: 'background 0.15s, color 0.15s',
                        background: selectedOS === os.id ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)',
                        boxShadow: selectedOS === os.id ? 'inset 0 0 0 0.5px rgba(255,255,255,0.18)' : 'inset 0 0 0 0.5px rgba(255,255,255,0.07)',
                        color: selectedOS === os.id ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.38)',
                      }}>{os.label}</button>
                    ))}
                  </div>
                  {/* steps */}
                  {steps.map(({ id, label, cmd, copy, isUrl }) => (
                    <div key={id} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'flex-start' }}>
                      <div style={{
                        flexShrink: 0, width: 20, height: 20, borderRadius: 6, marginTop: 2,
                        background: 'rgba(255,255,255,0.07)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 9.5, fontWeight: 700, color: 'rgba(255,255,255,0.4)',
                        fontFamily: 'var(--ff-mono)',
                      }}>{id}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.4)', marginBottom: 4 }}>{label}</div>
                        <div style={{
                          display: 'flex', alignItems: 'stretch',
                          background: 'rgba(255,255,255,0.05)',
                          boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.09)',
                          borderRadius: 9, overflow: 'hidden',
                        }}>
                          {isUrl ? (
                            <a href={cmd} target="_blank" rel="noopener noreferrer" style={{
                              flex: 1, padding: '8px 10px', fontSize: 11,
                              color: 'rgba(123,224,177,0.85)',
                              fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                              display: 'block', textDecoration: 'none',
                            }}>{cmd}</a>
                          ) : (
                            <code style={{
                              flex: 1, padding: '8px 10px', fontSize: 11,
                              color: 'rgba(255,255,255,0.75)',
                              fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block',
                            }}>{cmd}</code>
                          )}
                          {copy && (
                            <button onClick={() => handleCopyCmd(id + selectedOS, cmd)} style={{
                              flexShrink: 0, padding: '8px 11px',
                              background: copiedStep === id + selectedOS ? 'rgba(123,224,177,0.12)' : 'rgba(255,255,255,0.05)',
                              border: 'none', borderLeft: '0.5px solid rgba(255,255,255,0.09)',
                              color: copiedStep === id + selectedOS ? '#7be0b1' : 'rgba(255,255,255,0.35)',
                              fontSize: 10.5, fontWeight: 600, cursor: 'pointer',
                              whiteSpace: 'nowrap', transition: 'color 0.2s, background 0.2s',
                            }}>{copiedStep === id + selectedOS ? '✓' : t('clone.copy')}</button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* ── footer ── */}
            <div style={{
              marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: 14, flexWrap: 'wrap',
            }}>
              {[
                { label: `v${typeof window.NEE2P_VERSION !== 'undefined' ? window.NEE2P_VERSION : '0.8.4'}`, href: 'https://github.com/www7man/Nee2P/releases' },
                { label: 'MIT',          href: 'https://github.com/www7man/Nee2P/blob/main/LICENSE' },
                { label: 'GitHub',       href: 'https://github.com/www7man/Nee2P' },
                { label: 'Security',     href: 'https://github.com/www7man/Nee2P/blob/main/SECURITY.md' },
              ].map(({ label, href }) => (
                <a key={href} href={href} target="_blank" rel="noopener noreferrer" style={{
                  fontSize: 10.5, color: 'rgba(255,255,255,0.28)', textDecoration: 'none',
                  letterSpacing: 0.2, fontWeight: 500,
                }}>{label}</a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Mode switcher sheet ── */}
      <ModeSwitcherSheet
        open={showModeSheet}
        currentMode={connMode}
        onSelect={(m) => { if (onChangeMode) onChangeMode(m); setShowModeSheet(false); }}
        onClose={() => setShowModeSheet(false)}
      />

      {/* ── FastFile role picker ── */}
      <FastFileScreen
        open={showFastFile}
        onClose={() => setShowFastFile(false)}
      />

      {/* ── FastNote create / open ── */}
      {showFastNote && <FastNoteScreen onClose={() => setShowFastNote(false)} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// FastFile — optical file transfer (screen → camera), powered by the decimen
// standalone HTML builds in /fastfile/. This is a role-picker overlay: the
// user picks Send (display the QR stream) or Receive (scan with the camera),
// and we open the matching standalone page in a new tab. No Nee2P state is
// involved — keep it fully local to WelcomeScreen.
function FastFileScreen({ open, onClose }) {
  const t = window.Nee2Pi18n.t;
  if (!open) return null;

  const openPage = (page) => {
    try { window.open(page, '_blank', 'noopener,noreferrer'); } catch { /* ignore */ }
  };

  const roles = [
    {
      key: 'send',
      icon: <Icon.Send size={22} color="rgba(255,255,255,0.9)" />,
      label: t('fastfile.send'),
      desc: t('fastfile.send.desc'),
      onClick: () => openPage('fastfile/sender.html'),
    },
    {
      key: 'receive',
      icon: <Icon.Eye size={22} color="rgba(255,255,255,0.9)" />,
      label: t('fastfile.receive'),
      desc: t('fastfile.receive.desc'),
      onClick: () => openPage('fastfile/receiver.html'),
    },
  ];

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 2000,
      background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      padding: '0 12px',
      paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))',
      animation: 'fade-up 0.2s ease',
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: '100%', maxWidth: 440, background: 'var(--sheet)',
        boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
        borderRadius: 22,
        padding: '20px 18px 22px',
        maxHeight: '88vh', overflowY: 'auto',
      }}>
        {/* ── header ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon.Bolt size={15} color="rgba(255,255,255,0.7)" />
            <span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.9)',
              letterSpacing: -0.3 }}>
              {t('fastfile.title')}
            </span>
          </div>
          <button onClick={onClose} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'rgba(255,255,255,0.3)', fontSize: 18, lineHeight: 1, padding: '2px 6px',
          }}>✕</button>
        </div>

        {/* ── description ── */}
        <p style={{ margin: '0 0 14px', fontSize: 12.5, fontWeight: 300,
          color: 'rgba(255,255,255,0.45)', lineHeight: 1.55, letterSpacing: -0.05 }}>
          {t('fastfile.desc')}
        </p>

        {/* ── role cards ── */}
        {roles.map(({ key, icon, label, desc, onClick: onPick }) => (
          <button key={key} onClick={onPick} style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 13,
            padding: '14px 14px', marginBottom: 8, cursor: 'pointer',
            borderRadius: 14, border: 'none',
            background: 'rgba(255,255,255,0.04)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.09)',
            textAlign: 'left', fontFamily: 'inherit',
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
          >
            <div style={{
              flexShrink: 0, width: 40, height: 40, borderRadius: 11,
              background: 'rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>{icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.9)',
                marginBottom: 2, letterSpacing: -0.2 }}>{label}</div>
              <div style={{ fontSize: 11.5, fontWeight: 300, color: 'rgba(255,255,255,0.4)',
                lineHeight: 1.4 }}>{desc}</div>
            </div>
            <Icon.Arrow size={13} color="rgba(255,255,255,0.35)" />
          </button>
        ))}

        {/* ── camera note ── */}
        <div style={{
          marginTop: 12, display: 'flex', gap: 8, alignItems: 'flex-start',
          padding: '9px 11px', borderRadius: 10,
          background: 'rgba(255,255,255,0.03)',
        }}>
          <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>📷</span>
          <span style={{ fontSize: 11, fontWeight: 300, color: 'rgba(255,255,255,0.45)',
            lineHeight: 1.5 }}>{t('fastfile.note')}</span>
        </div>

        {/* ── security warning (decimen carries no encryption) ── */}
        <div style={{
          marginTop: 8, display: 'flex', gap: 8, alignItems: 'flex-start',
          padding: '9px 11px', borderRadius: 10,
          background: 'rgba(232,180,90,0.08)',
        }}>
          <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>⚠️</span>
          <span style={{ fontSize: 10.5, fontWeight: 400, color: 'rgba(232,200,150,0.8)',
            lineHeight: 1.5, letterSpacing: -0.02 }}>{t('fastfile.warning')}</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// FastNote — RAM-only encrypted notes. The text is encrypted IN THE BROWSER
// (Argon2id over the opening code → AES-256-GCM); the relay only ever sees
// the ciphertext, an IV and SHA-256(code) as the lookup id. Destruction is
// enforced server-side (burn-on-open / N opens / TTL) and everything lives
// in RAM: a server restart wipes all notes forever. No database, no logs of
// note bodies, no recoverable code.
function FastNoteScreen({ onClose }) {
  const t = window.Nee2Pi18n.t;
  const [stage, setStage] = React.useState('choose'); // choose | create | created | open | result
  const [expiryMode, setExpiryMode] = React.useState('burn'); // burn | opens | time
  const [opensCount, setOpensCount] = React.useState('3');
  const [timeValue, setTimeValue] = React.useState('30');
  const [timeUnit, setTimeUnit] = React.useState('minutes'); // minutes | hours
  const [code, setCode] = React.useState('');
  const [text, setText] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState('');
  const [openCode, setOpenCode] = React.useState('');
  const [result, setResult] = React.useState(null); // {text, burned, opensLeft}
  const [copied, setCopied] = React.useState(false);

  const [expires, setExpires] = React.useState(null);
  const request = React.useRef(null);
  React.useEffect(() => () => request.current?.abort(), []);

  const basePath = location.pathname.replace(/[^/]*$/, '');
  const C = window.Nee2PCrypto;

  // Draw uniformly from the alphabet, discarding the unused byte range.
  const genCode = () => {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let out = '';
    while (out.length < 16) {
      for (const b of crypto.getRandomValues(new Uint8Array(24))) {
        if (b >= 256 - 256 % alphabet.length) continue;
        out += alphabet[b % alphabet.length];
        if (out.length === 16) break;
      }
    }
    out = out.match(/.{4}/g).join('-');
    setCode(out);
    setErr('');
  };

  const normCode = (s) => String(s || '').replace(/[\s-]+/g, '').toUpperCase();

  const createNote = async () => {
    setErr('');
    const nc = normCode(code);
    if (!nc || nc.length < 6) { setErr(t('fastnote.err.code')); return; }
    if (!text.trim()) { setErr(t('fastnote.err.text')); return; }
    const ttl = Number(timeValue) * (timeUnit === 'hours' ? 3600000 : 60000);
    if (expiryMode === 'time' && (!Number.isInteger(Number(timeValue)) || ttl < 60000 || ttl > 48 * 3600000)) {
      setErr(t('fastnote.range')); return;
    }
    if (expiryMode === 'opens' && (!Number.isInteger(Number(opensCount)) || +opensCount < 1 || +opensCount > 100)) {
      setErr(t('fastnote.count')); return;
    }
    if (new TextEncoder().encode(text).length > 49152 - 16) { setErr(t('fastnote.large')); return; }
    request.current = new AbortController();
    setBusy(true);
    try {
      const keyObj = await C.deriveKey('fastnote.v1:' + nc);
      const { iv, ct } = await C.encrypt(keyObj.key, text);
      const id = await C.sha256Hex('fastnote.id.v1:' + nc);
      const payload = { id, iv, ct };
      if (expiryMode === 'burn')       payload.burnOnOpen = true;
      else if (expiryMode === 'opens') payload.maxOpens = Number(opensCount);
      else payload.ttlMs = ttl;
      const r = await fetch(basePath + 'r/note/put', {
        signal: request.current.signal, method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = await r.json().catch(() => ({}));
      if (r.status === 409) { setErr(t('fastnote.conflict')); return; }
      if (!r.ok || !out.ok) throw new Error('put-failed');
      setText('');
      setExpires(new Date(out.expiresAt).toLocaleString(window.Nee2Pi18n.getLang()));
      setStage('created');
    } catch (e) {
      setErr(t('fastnote.err.net'));
    } finally {
      setBusy(false);
    }
  };

  const openNote = async () => {
    setErr('');
    const nc = normCode(openCode);
    if (!nc) { setErr(t('fastnote.err.code')); return; }
    request.current = new AbortController();
    setBusy(true);
    try {
      const id = await C.sha256Hex('fastnote.id.v1:' + nc);
      const r = await fetch(basePath + 'r/note/get', {
        signal: request.current.signal, method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error('net');
      if (!out.ok) { setErr(t('fastnote.notfound')); return; }
      const keyObj = await C.deriveKey('fastnote.v1:' + nc);
      let plain;
      try {
        plain = await C.decrypt(keyObj.key, out.iv, out.ct);
      } catch {
        // Server found the id but GCM auth failed — shouldn't happen for a
        // SHA-256-matched code, but treat as wrong code rather than crash.
        setErr(t('fastnote.badcode'));
        return;
      }
      setOpenCode('');
      setResult({ text: plain, burned: !!out.burned, opensLeft: out.opensLeft });
      setStage('result');
    } catch {
      setErr(t('fastnote.err.net'));
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  };

  const inputStyle = {
    width: '100%', padding: '10px 12px', borderRadius: 10, border: 'none',
    background: 'rgba(255,255,255,0.05)', boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1)',
    color: 'rgba(255,255,255,0.9)', fontSize: 13, fontFamily: 'inherit',
    outline: 'none', letterSpacing: 0.2,
  };
  const labelStyle = {
    display: 'block', fontSize: 11, fontWeight: 600, letterSpacing: 1.2,
    textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)',
    fontFamily: 'var(--ff-mono)', marginBottom: 6,
  };
  const primaryBtn = {
    width: '100%', height: 46, borderRadius: 13, border: 'none', cursor: busy ? 'wait' : 'pointer',
    background: 'rgba(123,224,177,0.16)', color: '#7be0b1', fontSize: 13.5, fontWeight: 600,
    fontFamily: 'inherit', letterSpacing: 0.2, transition: 'background 0.15s',
  };
  const segBtn = (active) => ({
    flex: 1, padding: '9px 4px', minHeight: 42, borderRadius: 9, border: 'none', cursor: 'pointer',
    fontSize: 11, fontWeight: 600, fontFamily: 'inherit', letterSpacing: 0.1,
    background: active ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)',
    boxShadow: active ? 'inset 0 0 0 0.5px rgba(255,255,255,0.2)' : 'inset 0 0 0 0.5px rgba(255,255,255,0.07)',
    color: active ? 'rgba(255,255,255,0.9)' : '#b5c2dd',
    transition: 'background 0.15s, color 0.15s',
  });

  return (
    <div className="note-layer" onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 2000,
      background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      padding: '0 12px',
      paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))',
      animation: 'fade-up 0.2s ease',
    }}>
      <div className="note-sheet" role="dialog" aria-modal="true" aria-label={t('fastnote.title')} onClick={(e) => e.stopPropagation()} style={{
        width: '100%', maxWidth: 468, background: 'var(--sheet)',
        boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
        borderRadius: 22,
        padding: '20px 18px 22px',
        maxHeight: '88vh', overflowY: 'auto',
      }}>
        {/* ── header ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon.Lock size={15} color="rgba(255,255,255,0.7)" />
            <span style={{ fontSize: 18, fontWeight: 600, color: 'rgba(255,255,255,0.9)', letterSpacing: -0.3 }}>
              {t('fastnote.title')}
            </span>
          </div>
          <button autoFocus aria-label={t('common.close')} onClick={onClose} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: '#b5c2dd', fontSize: 18, lineHeight: 1, height: 36, width: 36,
          }}>✕</button>
        </div>

        {/* ── choose: создать или открыть? ── */}
        {stage === 'choose' && (<div>
          <p style={{ margin: '0 0 14px', fontSize: 14, fontWeight: 400,
            color: '#b5c2dd', lineHeight: 1.55, letterSpacing: -0.05 }}>
            {t('fastnote.choose')}
          </p>
          {[
            { key: 'create', icon: <Icon.Plus size={22} color="rgba(255,255,255,0.9)" />, label: t('fastnote.create'), desc: t('fastnote.create.desc'), go: () => { setStage('create'); if (!code) genCode(); } },
            { key: 'open',   icon: <Icon.Eye size={22} color="rgba(255,255,255,0.9)" />,   label: t('fastnote.open'),   desc: t('fastnote.open.desc'),   go: () => setStage('open') },
          ].map(({ key, icon, label, desc, go }) => (
            <button key={key} onClick={go} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 13,
              padding: '14px 14px', marginBottom: 8, cursor: 'pointer',
              borderRadius: 14, border: 'none',
              background: 'rgba(255,255,255,0.04)',
              boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.09)',
              textAlign: 'left', fontFamily: 'inherit', transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
            >
              <div style={{
                flexShrink: 0, width: 40, height: 40, borderRadius: 11,
                background: 'rgba(255,255,255,0.06)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.9)', marginBottom: 2, letterSpacing: -0.2 }}>{label}</div>
                <div style={{ fontSize: 13, fontWeight: 400, color: '#b5c2dd', lineHeight: 1.4 }}>{desc}</div>
              </div>
              <Icon.Arrow size={13} color="rgba(255,255,255,0.35)" />
            </button>
          ))}
          <div style={{
            marginTop: 12, display: 'flex', gap: 8, alignItems: 'flex-start',
            padding: '9px 11px', borderRadius: 10, background: 'rgba(255,255,255,0.03)',
          }}>
            <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>🔒</span>
            <span style={{ fontSize: 13, fontWeight: 400, color: '#b5c2dd', lineHeight: 1.5 }}>{t('fastnote.desc')}</span>
          </div>
          <div style={{
            marginTop: 8, display: 'flex', gap: 8, alignItems: 'flex-start',
            padding: '9px 11px', borderRadius: 10, background: 'rgba(232,180,90,0.08)',
          }}>
            <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>⚠️</span>
            <span style={{ fontSize: 12.5, fontWeight: 400, color: 'rgba(232,200,150,0.8)', lineHeight: 1.5, letterSpacing: -0.02 }}>{t('fastnote.ram')}</span>
          </div>
        </div>)}

        {/* ── create form ── */}
        {stage === 'create' && (<div>
          <label style={labelStyle}>{t('fastnote.expiry')}</label>
          <div style={{ display: 'flex', gap: 5, marginBottom: 10 }}>
            <button style={segBtn(expiryMode === 'burn')}  onClick={() => setExpiryMode('burn')}>🔥 {t('fastnote.burn')}</button>
            <button style={segBtn(expiryMode === 'opens')} onClick={() => setExpiryMode('opens')}>{t('fastnote.opens')}</button>
            <button style={segBtn(expiryMode === 'time')}  onClick={() => setExpiryMode('time')}>⏱ {t('fastnote.time')}</button>
          </div>
          {expiryMode === 'opens' && (<div style={{ marginBottom: 10 }}>
            <label style={labelStyle}>{t('fastnote.opens_count')}</label>
            <input type="number" min="1" max="100" value={opensCount}
              onChange={(e) => setOpensCount(e.target.value)} style={inputStyle} />
          </div>)}
          {expiryMode === 'time' && (<div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>{t('fastnote.time_value')}</label>
              <input type="number" min="1" max={timeUnit === 'hours' ? 48 : 2880} value={timeValue}
                onChange={(e) => setTimeValue(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ width: 120 }}>
              <label style={labelStyle}>&nbsp;</label>
              <div style={{ display: 'flex', gap: 4 }}>
                <button style={segBtn(timeUnit === 'minutes')} onClick={() => setTimeUnit('minutes')}>{t('fastnote.minutes')}</button>
                <button style={segBtn(timeUnit === 'hours')}   onClick={() => setTimeUnit('hours')}>{t('fastnote.hours')}</button>
              </div>
            </div>
          </div>)}

          <label style={labelStyle}>{t('fastnote.code')}</label>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input autoComplete="off" disabled={busy} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX-XXXX-XXXX" spellCheck="false" autoCapitalize="characters"
              style={{ ...inputStyle, flex: 1, fontFamily: 'var(--ff-mono)', letterSpacing: 1.5 }} />
            <button aria-label={t('created.step1.random')} disabled={busy} onClick={genCode} style={{
              flexShrink: 0, padding: '0 12px', borderRadius: 10, border: 'none', cursor: 'pointer',
              background: 'rgba(255,255,255,0.05)', boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1)',
              color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
            }}>↻</button>
          </div>

          <label style={labelStyle}>{t('fastnote.text')}</label>
          <textarea autoComplete="off" spellCheck={false} disabled={busy} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={t('fastnote.text.ph')} rows={5}
            style={{ ...inputStyle, resize: 'vertical', minHeight: 90, lineHeight: 1.5 }} />

          {err && <div role="alert" style={{ marginTop: 8, fontSize: 13, color: '#e88a8a', lineHeight: 1.5 }}>{err}</div>}

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button disabled={busy} onClick={() => { setStage('choose'); setErr(''); setCode(''); setOpenCode(''); setText(''); }} style={{
              ...primaryBtn, background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.5)',
            }}>{t('fastnote.back')}</button>
            <button onClick={createNote} disabled={busy} style={primaryBtn}>{t('fastnote.create.btn')}</button>
          </div>
        </div>)}

        {/* ── created: show the code ── */}
        {stage === 'created' && (<div>
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <Icon.Check size={26} color="#7be0b1" />
            <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.9)', marginTop: 6 }}>
              {t('fastnote.created.title')}
            </div>
          </div>
          <label style={labelStyle}>{t('fastnote.created.code')}</label>
          <button onClick={copyCode} style={{
            width: '100%', padding: '14px 10px', borderRadius: 12, border: 'none', cursor: 'pointer',
            background: 'rgba(123,224,177,0.08)', boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.25)',
            color: '#7be0b1', fontSize: 17, fontWeight: 700,
            fontFamily: 'var(--ff-mono)', letterSpacing: 2,
          }}>{copied ? t('fastnote.copied') : code}</button>
          <div style={{
            marginTop: 10, display: 'flex', gap: 8, alignItems: 'flex-start',
            padding: '9px 11px', borderRadius: 10, background: 'rgba(232,180,90,0.08)',
          }}>
            <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>⚠️</span>
            <span style={{ fontSize: 12.5, fontWeight: 400, color: 'rgba(232,200,150,0.8)', lineHeight: 1.5, letterSpacing: -0.02 }}>
              {t('fastnote.created.warn')}
            </span>
          </div>
          <p className="note-expiry">{t('fastnote.until')} {expires}</p>
          <button onClick={onClose} style={{ ...primaryBtn, marginTop: 12 }}>{t('fastnote.done')}</button>
        </div>)}

        {/* ── open form ── */}
        {stage === 'open' && (<div>
          <label style={labelStyle}>{t('fastnote.code')}</label>
          <input autoComplete="off" disabled={busy} value={openCode} onChange={(e) => setOpenCode(e.target.value.toUpperCase())}
            placeholder={t('fastnote.open.code.ph')} spellCheck="false" autoCapitalize="characters"
            style={{ ...inputStyle, fontFamily: 'var(--ff-mono)', letterSpacing: 1.5 }} />
          {err && <div role="alert" style={{ marginTop: 8, fontSize: 13, color: '#e88a8a', lineHeight: 1.5 }}>{err}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button disabled={busy} onClick={() => { setStage('choose'); setErr(''); setCode(''); setOpenCode(''); setText(''); }} style={{
              ...primaryBtn, background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.5)',
            }}>{t('fastnote.back')}</button>
            <button onClick={openNote} disabled={busy} style={primaryBtn}>{t('fastnote.open.btn')}</button>
          </div>
        </div>)}

        {/* ── result ── */}
        {stage === 'result' && result && (<div>
          {result.burned && (<div style={{
            display: 'flex', gap: 8, alignItems: 'flex-start',
            padding: '9px 11px', borderRadius: 10, background: 'rgba(232,120,90,0.1)', marginBottom: 10,
          }}>
            <span style={{ fontSize: 12, lineHeight: 1.4, flexShrink: 0 }}>🔥</span>
            <span style={{ fontSize: 12.5, fontWeight: 400, color: 'rgba(240,170,150,0.9)', lineHeight: 1.5 }}>
              {t('fastnote.burned')}
            </span>
          </div>)}
          {typeof result.opensLeft === 'number' && result.opensLeft > 0 && (<div style={{
            fontSize: 11, color: '#b5c2dd', marginBottom: 10, fontFamily: 'var(--ff-mono)',
          }}>{t('fastnote.opensleft')}: {result.opensLeft}</div>)}
          <div style={{
            padding: '13px 14px', borderRadius: 12,
            background: 'rgba(255,255,255,0.04)', boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.09)',
            fontSize: 13.5, color: 'rgba(255,255,255,0.85)', lineHeight: 1.6,
            whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontWeight: 400,
            // The app shell disables text selection globally (user-select:
            // none in index.html) — the note body must stay selectable so
            // the reader can copy just a fragment of it.
            userSelect: 'text', WebkitUserSelect: 'text', cursor: 'text',
          }}>{result.text}</div>
          <button onClick={onClose} style={{ ...primaryBtn, marginTop: 12 }}>{t('fastnote.done')}</button>
        </div>)}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Static, local vector art. No canvas fingerprint, network font or image request.
function ConnectOrb() {
  return (
    <svg className="orbit" viewBox="0 0 560 500" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="aura">
          <stop stopColor="#6285ff" stopOpacity=".55"/><stop offset=".62" stopColor="#2c63c9" stopOpacity=".16"/>
          <stop offset="1" stopColor="#2a4add" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="globe" cx=".28" cy=".17" r=".85">
          <stop stopColor="#87edff"/><stop offset=".17" stopColor="#367cc7"/><stop offset=".52" stopColor="#101d42"/>
          <stop offset=".82" stopColor="#101636"/><stop offset=".95" stopColor="#4546ae"/><stop offset="1" stopColor="#a1ceff"/>
        </radialGradient>
        <radialGradient id="glass" cx=".57" cy=".61" r=".61">
          <stop offset=".68" stopColor="#79aaff" stopOpacity="0"/>
          <stop offset=".94" stopColor="#9beeff" stopOpacity=".56"/><stop offset="1" stopColor="#efffff"/>
        </radialGradient>
        <linearGradient id="arc" x2=".9" y2=".5">
          <stop stopColor="#72a5ff" stopOpacity=".15"/><stop offset=".5" stopColor="#c0e1ff"/><stop offset="1" stopColor="#6584ff" stopOpacity=".3"/>
        </linearGradient>
        <linearGradient id="latch" x2=".4" y2="1">
          <stop stopColor="white"/><stop offset="1" stopColor="#cddfff"/>
        </linearGradient>
        <radialGradient id="moon" cx=".27" cy=".18" r=".85">
          <stop stopColor="#fff"/><stop offset=".33" stopColor="#91f6f2"/><stop offset="1" stopColor="#2e85c4"/>
        </radialGradient>
        <filter id="shine" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7"/></filter>
      </defs>
      <circle cx="280" cy="250" r="280" fill="url(#aura)"/>
      <g stroke="#849bff" strokeWidth="1">
        <circle cx="280" cy="250" r="222" opacity=".32" strokeDasharray="1 7"/>
        <circle cx="280" cy="250" r="171" opacity=".16"/>
        <ellipse cx="280" cy="250" rx="248" ry="98" transform="rotate(32 280 250)" opacity=".32"/>
        <ellipse cx="280" cy="250" rx="266" ry="103" transform="rotate(-24 280 250)" opacity=".55"/>
      </g>
      <g fill="#bbd7ff">
        {[[45,249],[87,77],[103,344],[92,190],[223,68],[314,96],[165,416],[430,411],[513,215],
          [447,315],[266,448],[452,182],[365,408],[247,33],[397,126],[135,298],[522,312],[179,160]].map(([x,y],i) =>
          <circle key={x} cx={x} cy={y} r={i%3+0.6} opacity={0.34 + (i%4)*0.17}/>)}
        <path d="M389 38l2 10 9 2-9 2-2 10-2-10-9-2 9-2zM79 277l1 7 7 1-7 1-1 7-1-7-7-1 7-1z"/>
      </g>
      <circle cx="280" cy="250" r="130" fill="url(#globe)"/>
      <circle cx="280" cy="250" r="130" fill="url(#glass)" stroke="url(#arc)" strokeWidth="2"/>
      <path d="M169 213Q196 124 298 133" stroke="#e5faff" strokeWidth="9" filter="url(#shine)" opacity=".75"/>
      <path d="M235 364Q328 399 388 301" stroke="#939aff" strokeWidth="5" filter="url(#shine)"/>
      <path d="M157 267 C170 338 248 381 324 341 Q246 393 186 328Z" fill="#77eeff" opacity=".63" filter="url(#shine)"/>
      <path d="M170 194 Q212 110 306 129 Q222 127 170 194Z" fill="white"/>
      <path d="M370 168 Q448 267 354 349 Q427 264 370 168Z" fill="#bceaff" opacity=".86"/>
      <ellipse cx="219" cy="156" rx="25" ry="5" fill="#fff" opacity=".84" transform="rotate(-29 219 156)"/>
      <path d="M249 239v-20a31 31 0 0 1 62 0v20" stroke="url(#latch)" strokeWidth="11" strokeLinecap="round"/>
      <rect x="233" y="231" width="94" height="76" rx="19" fill="url(#latch)"/>
      <path d="M274 272a10 10 0 1 1 12 0v9a6 6 0 0 1-12 0z" fill="#354cae"/>
      <path d="M14 250a266 103 0 0 0 532 0" transform="rotate(-24 280 250)" stroke="url(#arc)" strokeWidth="2"/>
      <g fill="url(#globe)">
        <circle cx="118" cy="112" r="18"/><circle cx="481" cy="362" r="12"/><circle cx="347" cy="460" r="6"/>
      </g>
      <circle cx="138" cy="397" r="18" fill="#5af7ff" opacity=".27" filter="url(#shine)"/>
      <circle cx="138" cy="397" r="12" fill="url(#moon)"/>
      <circle cx="464" cy="127" r="7" fill="url(#moon)"/>
    </svg>
  );
}

function CreatedScreen({ palette, phrase, setPhrase, onGenerateSeed,
                         ttlOptions, ttlId, setTtlId,
                         groupOptions, groupMax, setGroupMax,
                         password, setPassword,
                         rememberMe, setRememberMe,
                         busy, error, onCancel, onSubmit }) {
  const p = usePalette(palette);
  // ─── viewport / keyboard handling (owner: keyboard-layout) ───
  // Single outer <div> sized via height: '100%' (no useViewportHeight,
  // no inner sub-components declared inside this function — both used to
  // remount <input> on every visualViewport tick and swallow taps / cause
  // flicker). All three steps render through one return; only the middle
  // "Content" section branches on `step`.
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const [step, setStep] = React.useState(1);
  const [showPwd, setShowPwd] = React.useState(false);

  const trimmed = (phrase || '').trim();
  const hasPhrase = trimmed.length > 0;
  const hash = hasPhrase ? md5(trimmed.toLowerCase()) : '';
  const canSubmit = hash && password.length >= 4 && !busy;

  // Step 1 exits the flow, 2/3 go back one step.
  const handleBack = () => step === 1 ? onCancel() : setStep(s => s - 1);
  // Step 1 → 2: if phrase is empty, generate one and STAY so the user
  // can read it; advance only on the second tap.
  const handleNext1 = () => {
    if (!hasPhrase) { onGenerateSeed && onGenerateSeed(); return; }
    setStep(2);
  };

  // Per-step copy + CTA wiring. Kept as a plain data lookup (not a sub-
  // component) so React component identity stays stable across re-renders.
  const META = {
    1: { title: t('created.step1.title'), hint: t('created.step1.hint') },
    2: { title: t('created.step2.title'), hint: t('created.step2.hint') },
    3: { title: t('created.step3.title'), hint: t('created.step3.hint') },
  };

  return (
    <div className="no-scrollbar" style={{
      height: '100%',
      display: 'flex', flexDirection: 'column',
      padding: 'max(16px, env(safe-area-inset-top)) 18px max(20px, env(safe-area-inset-bottom))',
      position: 'relative',
      overflowY: 'auto',
    }}>

      {/* ── Header: back + progress dots + spacer ── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 22,
      }}>
        <button onClick={handleBack} aria-label={t('common.back')} style={{
          width: 44, height: 44, borderRadius: 14, padding: 0,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', flexShrink: 0,
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </button>

        <div style={{ display: 'flex', gap: 6 }}>
          {[1, 2, 3].map(n => (
            <div key={n} style={{
              height: 4, borderRadius: 9999,
              width: n === step ? 30 : 8,
              background: n < step
                ? 'rgba(255,255,255,0.5)'
                : n === step
                  ? (p.accent || '#fff')
                  : 'rgba(255,255,255,0.12)',
              transition: 'width 0.3s ease, background 0.3s ease',
            }} />
          ))}
        </div>

        <div style={{ width: 44, flexShrink: 0 }} />
      </div>

      {/* ── Title + hint (shared layout, copy from META[step]) ── */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{
          margin: 0,
          fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 32, lineHeight: 1.1, fontWeight: 400, letterSpacing: -0.6,
          color: 'var(--tx-100)',
        }}>
          {META[step].title}
        </h1>
        <p style={{
          margin: '10px auto 0', maxWidth: 300,
          fontSize: 13, color: 'var(--tx-60)',
          lineHeight: 1.55, letterSpacing: -0.05,
        }}>
          {META[step].hint}
        </p>
      </div>

      {/* ── Content per step ── */}

      {step === 1 && (
        <div>
          <Glass radius={18} padding="14px 16px" strong>
            <input
              value={phrase}
              onChange={(e) => setPhrase((e.target.value || '').toLowerCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleNext1()}
              placeholder={t('created.step1.placeholder')}
              maxLength={120}
              inputMode="text"
              enterKeyHint="next"
              autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              style={{
                width: '100%', background: 'transparent', border: 'none', outline: 'none',
                color: 'var(--tx-100)', fontSize: 16, fontWeight: 500,
                letterSpacing: -0.1, padding: '4px 0', fontFamily: 'inherit',
              }}
            />
          </Glass>

          <div style={{
            marginTop: 10, display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', gap: 10,
          }}>
            <button onClick={() => onGenerateSeed && onGenerateSeed()} style={{
              height: 32, padding: '0 14px', border: 'none', cursor: 'pointer',
              borderRadius: 9999, background: 'rgba(255,255,255,0.06)',
              color: 'var(--tx-80)', fontSize: 11, fontWeight: 600, letterSpacing: 0.6,
              fontFamily: 'inherit', textTransform: 'uppercase',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
            }}>
              {t('created.step1.random')}
            </button>
            <div style={{
              fontSize: 10, color: 'var(--tx-40)',
              letterSpacing: 0.4, textTransform: 'uppercase',
              fontFamily: 'var(--ff-mono)',
            }}>
              {trimmed.length} / 120
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>

          {/* TTL chooser */}
          <div>
            <div style={{
              fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
              textTransform: 'uppercase', marginBottom: 12,
              fontFamily: 'var(--ff-mono)', textAlign: 'center',
            }}>
              {t('created.step2.ttl_label')}
            </div>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
              {ttlOptions.map(o => {
                const on = ttlId === o.id;
                return (
                  <button key={o.id} onClick={() => setTtlId(o.id)} style={{
                    border: 'none', cursor: 'pointer',
                    minHeight: 36, padding: '8px 16px', borderRadius: 9999,
                    background: on ? p.accent : 'rgba(255,255,255,0.06)',
                    color:      on ? p.text   : 'var(--tx-80)',
                    fontSize: 13, fontWeight: 600, letterSpacing: 0.2, fontFamily: 'inherit',
                    boxShadow: on
                      ? `0 4px 12px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`
                      : 'inset 0 1px 0 rgba(255,255,255,0.12)',
                    transition: 'background 0.25s ease, color 0.25s ease',
                  }}>{t(`settings.ttl.${o.id}`)}</button>
                );
              })}
            </div>
          </div>

          {/* Group size chooser */}
          {Array.isArray(groupOptions) && typeof setGroupMax === 'function' && (
            <div>
              <div style={{
                fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
                textTransform: 'uppercase', marginBottom: 12,
                fontFamily: 'var(--ff-mono)', textAlign: 'center',
              }}>
                {t('created.step2.slots_label')}
              </div>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
                {groupOptions.map(n => {
                  const on = groupMax === n;
                  return (
                    <button key={n} onClick={() => setGroupMax(n)} style={{
                      border: 'none', cursor: 'pointer',
                      minWidth: 48, minHeight: 36, padding: '8px 14px', borderRadius: 9999,
                      background: on ? p.accent : 'rgba(255,255,255,0.06)',
                      color:      on ? p.text   : 'var(--tx-80)',
                      fontSize: 14, fontWeight: 700, letterSpacing: 0.2,
                      fontFamily: 'var(--ff-mono)',
                      boxShadow: on
                        ? `0 4px 12px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`
                        : 'inset 0 1px 0 rgba(255,255,255,0.12)',
                      transition: 'background 0.25s ease, color 0.25s ease',
                    }}>{n}</button>
                  );
                })}
              </div>
              {groupMax === 2 && (
                <div style={{
                  marginTop: 10, textAlign: 'center',
                  fontSize: 11, color: 'var(--tx-40)', letterSpacing: -0.05,
                }}>
                  {t('created.step2.slots_two')}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* NOTE: hash preview block was removed by user request — the phrase
              identity is implicit at this point in the flow, and the hash was
              taking vertical space without adding actionable information. */}

          <Glass radius={18} padding="14px 16px" strong>
            <div style={{
              fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
              textTransform: 'uppercase', marginBottom: 8,
              fontFamily: 'var(--ff-mono)',
            }}>
              {t('created.step3.pwd_label')}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icon.Lock size={16} color="rgba(255,255,255,0.7)" />
              <input
                autoFocus
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canSubmit && onSubmit()}
                placeholder={t('created.step3.pwd_placeholder')}
                enterKeyHint="go"
                autoComplete="new-password"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  color: '#fff', fontSize: 18, fontWeight: 600,
                  fontFamily: showPwd ? 'var(--ff-mono)' : 'inherit',
                  letterSpacing: showPwd ? 0.5 : 4, padding: '4px 0',
                }}
              />
              <button onClick={() => setShowPwd(v => !v)} aria-label="toggle visibility" style={{
                background: 'none', border: 'none', cursor: 'pointer',
                width: 36, height: 36, display: 'flex',
                alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon.Eye closed={!showPwd} size={16} color="rgba(255,255,255,0.7)" />
              </button>
            </div>
          </Glass>

          <RememberMeToggle palette={palette}
            checked={!!rememberMe}
            onChange={(v) => setRememberMe && setRememberMe(v)} />

          {error && (
            <Glass radius={14} padding="10px 14px">
              <div style={{ fontSize: 12, color: '#ff8a8a', textAlign: 'center', letterSpacing: -0.05 }}>
                {error}
              </div>
            </Glass>
          )}
        </div>
      )}

      {/* ── Spacer pushes CTA to the bottom (or just above the keyboard) ── */}
      <div style={{ flex: 1, minHeight: 20 }} />

      {/* ── Footer CTA per step ── */}
      {step === 1 && (
        <GlassButton primary palette={palette}
          icon={<Icon.Arrow size={15} color={p.text} dir="right" />}
          iconRight onClick={handleNext1}>
          {hasPhrase ? t('common.next') : t('created.step1.next_generate')}
        </GlassButton>
      )}
      {step === 2 && (
        <GlassButton primary palette={palette}
          icon={<Icon.Arrow size={15} color={p.text} dir="right" />}
          iconRight onClick={() => setStep(3)}>
          {t('common.next')}
        </GlassButton>
      )}
      {step === 3 && (
        <GlassButton primary={canSubmit} palette={palette} disabled={!canSubmit}
          icon={canSubmit
            ? <Icon.Plus size={16} color={p.text} />
            : <Icon.Lock size={14} color="var(--tx-40)" />}
          onClick={onSubmit}>
          {busy
            ? t('created.step3.busy')
            : canSubmit
              ? t('welcome.create')
              : t('created.step3.need_pwd')}
        </GlassButton>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// RememberMeToggle — opt-in checkbox for "Remember me on this device".
// Shared by CreatedScreen and JoinScreen so the wording / visual stay in
// lockstep. Includes the warning copy required by the persistence threat
// model: phrase + password are stored locally encrypted under a device key.
// Default off — the user has to actively check it.
function RememberMeToggle({ palette, checked, onChange }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  return (
    <div style={{ marginTop: 10 }}>
      <Glass radius={14} padding="10px 12px">
        <label style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
          fontFamily: 'inherit',
        }}>
          <input type="checkbox" checked={!!checked}
            onChange={(e) => onChange && onChange(!!e.target.checked)}
            style={{
              appearance: 'auto', WebkitAppearance: 'checkbox',
              width: 16, height: 16, marginTop: 2,
              accentColor: p.accent || '#7be0b1',
              cursor: 'pointer', flexShrink: 0,
            }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: 13, fontWeight: 600, color: 'var(--tx-100)',
              letterSpacing: -0.1, lineHeight: 1.35,
            }}>
              {t('pwd.remember')}
            </div>
            <div style={{
              marginTop: 4, fontSize: 11, color: 'var(--tx-60)',
              lineHeight: 1.45, letterSpacing: -0.05,
            }}>
              {t('pwd.remember_desc')}
            </div>
          </div>
        </label>
      </Glass>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// ─── JoinScreen helpers (i18n-wrapped) ───────────────────────
// fmtAgo / fmtLeft are pure functions called from JSX render trees that
// already subscribe to language changes via useLang() — so reading
// window.Nee2Pi18n.t lazily here is safe: each render re-invokes the
// helpers with the current language.
function _i18nT(key, fallback) {
  const i18n = typeof window !== 'undefined' && window.Nee2Pi18n;
  return (i18n && i18n.t(key)) || fallback;
}
function fmtAgo(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60)  return s + _i18nT('time.ago_s', 'с назад');
  const m = Math.floor(s / 60);
  if (m < 60)  return m + _i18nT('time.ago_m', 'м назад');
  const h = Math.floor(m / 60);
  if (h < 24)  return h + _i18nT('time.ago_h', 'ч назад');
  return Math.floor(h / 24) + _i18nT('time.ago_d', 'д назад');
}
function fmtLeft(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 60)  return m + _i18nT('time.left_min', ' мин');
  const h = Math.floor(m / 60);
  if (h < 24)  return h + _i18nT('time.left_h', 'ч ') + (m % 60) + _i18nT('time.left_m', 'м');
  return Math.floor(h / 24) + _i18nT('time.left_d', 'д ') + (h % 24) + _i18nT('time.left_hh', 'ч');
}

// ─── JoinStep1 / JoinStep2 / JoinScreen UX (owner: main-ux) ───────────────
// Step 1 — phrase input only (clean, no distractions)
function JoinStep1({ palette, value, setValue, onBack, onNext }) {
  const p = usePalette(palette);
  // ─── viewport / keyboard handling (owner: keyboard-layout) ───
  // No useViewportHeight() — .app-frame already follows the keyboard via
  // CSS var(--vvh). React state would only re-render and risk dropping focus.
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const trimmed = (value || '').trim();
  const validInput = trimmed.length > 0;
  const hashRegex = /^[a-f0-9]{32}$/i;
  const isHash = hashRegex.test(trimmed);
  const finalHash = trimmed ? (isHash ? trimmed.toLowerCase() : md5(trimmed.toLowerCase())) : '';

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 18px', position: 'relative', overflow: 'hidden' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button aria-label={t('common.back')} onClick={onBack} style={{
          width: 44, height: 44, borderRadius: 14,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </button>
        <Logo size={9} palette={palette} />
        <div style={{ width: 44 }} />
      </div>

      {/* Title */}
      <div style={{ textAlign: 'center', marginTop: 36, animation: 'welcome-rise 0.5s ease both' }}>
        <h1>{t('join.title')}</h1>
        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--tx-60)', lineHeight: 1.55 }}>
          {t('join.subtitle')}
        </div>
      </div>

      {/* Input */}
      <div style={{ marginTop: 28, animation: 'welcome-rise 0.5s 0.1s ease both' }}>
        <Glass radius={20} padding="14px 16px" strong>
          <textarea
            value={value}
            onChange={(e) => setValue((e.target.value || '').toLowerCase())}
            placeholder={t('join.placeholder')}
            rows={3}
            inputMode="text"
            enterKeyHint="next"
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
            style={{
              width: '100%', background: 'transparent', border: 'none', outline: 'none',
              color: 'var(--tx-100)', fontSize: 16, fontWeight: 500,
              letterSpacing: -0.1, fontFamily: 'inherit',
              resize: 'none', minHeight: 72,
            }}
          />
        </Glass>

        {/* Mini hash hint */}
        {validInput && (
          <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center' }}>
            <Glass radius={9999} padding="5px 12px">
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                fontSize: 10, color: 'var(--tx-60)', letterSpacing: 1.4,
                textTransform: 'uppercase', fontFamily: 'var(--ff-mono)',
              }}>
                {isHash
                  ? <Icon.Check size={10} color={p.a} />
                  : <Icon.Key size={10} color="var(--tx-60)" />}
                {finalHash.slice(0, 8)}…{finalHash.slice(-4)}
              </div>
            </Glass>
          </div>
        )}

        {/* Clear */}
        {value && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
            <button onClick={() => setValue('')} style={{
              height: 30, padding: '0 12px', border: 'none', cursor: 'pointer',
              borderRadius: 10, background: 'rgba(255,255,255,0.05)',
              color: 'var(--tx-60)', fontSize: 11, fontFamily: 'inherit', letterSpacing: 0.3,
            }}>{t('join.clear')}</button>
          </div>
        )}
      </div>

      <div style={{ flex: 1, minHeight: 24 }} />

      <GlassButton primary={validInput} palette={palette} disabled={!validInput}
        icon={<Icon.Arrow size={16} color={validInput ? p.text : 'var(--tx-40)'} />}
        onClick={() => validInput && onNext()}>
        {validInput ? t('join.find') : t('join.enter_phrase')}
      </GlassButton>
    </div>
  );
}

// Step 2 — peek results: loading / missing / exists
function JoinStep2({ palette, value, password, setPassword,
                     rememberMe, setRememberMe,
                     onBack, onContinue, onCreateInstead, busy, error }) {
  const p = usePalette(palette);
  // ─── viewport / keyboard handling (owner: keyboard-layout) ───
  // No useViewportHeight() — see JoinStep1 / CreatedScreen for rationale.
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const [showPwd, setShowPwd] = React.useState(false);
  const trimmed = (value || '').trim();
  const hashRegex = /^[a-f0-9]{32}$/i;
  const isHash = hashRegex.test(trimmed);
  const finalHash = trimmed ? (isHash ? trimmed.toLowerCase() : md5(trimmed.toLowerCase())) : '';
  const valid = trimmed.length > 0 && password.length >= 4 && !busy;

  const [peek, setPeek] = React.useState({ state: 'loading' });
  React.useEffect(() => {
    if (!finalHash) return;
    let cancelled = false;
    setPeek({ state: 'loading' });
    const timer = setTimeout(async () => {
      if (cancelled) return;
      const r = (window.Nee2PPeek && window.Nee2PPeek.peekRoom)
        ? await window.Nee2PPeek.peekRoom(finalHash)
        : { ok: false };
      if (cancelled) return;
      if (!r || !r.ok)   { setPeek({ state: 'error' }); return; }
      if (!r.exists)     { setPeek({ state: 'missing' }); return; }
      setPeek({
        state:    'exists',
        online:   r.online   | 0,
        claimed:  r.claimed  | 0,
        groupMax: r.groupMax | 0,
        expiresAt: r.expiresAt  || 0,
        createdAt: r.createdAt  || 0,
        paired:   !!r.paired,
      });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [finalHash]);

  const Header = () => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div onClick={onBack} style={{
        width: 44, height: 44, borderRadius: 14,
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
        border: '0.5px solid rgba(255,255,255,0.12)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
      }}>
        <Icon.Arrow size={16} color="#fff" dir="left" />
      </div>
      <Logo size={9} palette={palette} />
      <div style={{ width: 44 }} />
    </div>
  );

  // ── loading ──
  if (peek.state === 'loading') return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '24px 18px' }}>
      <Header />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div style={{
          width: 42, height: 42, borderRadius: '50%',
          border: '2px solid rgba(255,255,255,0.08)',
          borderTopColor: p.a, animation: 'spin 0.8s linear infinite',
        }} />
        <div style={{ fontSize: 13, color: 'var(--tx-60)' }}>{t('join.checking')}</div>
      </div>
    </div>
  );

  // ── error ──
  if (peek.state === 'error') return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '24px 18px' }}>
      <Header />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <div style={{ fontSize: 36 }}>📡</div>
        <div style={{ fontSize: 15, fontWeight: 500, color: '#fff' }}>{t('common.no_conn')}</div>
        <div style={{ fontSize: 12, color: 'var(--tx-60)', textAlign: 'center', lineHeight: 1.55 }}>
          {t('join.net_retry')}
        </div>
      </div>
      <GlassButton palette={palette} onClick={onBack}>← {t('common.back')}</GlassButton>
    </div>
  );

  // ── missing ──
  if (peek.state === 'missing') return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '24px 18px' }}>
      <Header />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 18,
        animation: 'welcome-rise 0.4s ease both' }}>

        <div style={{
          width: 68, height: 68, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          border: '0.5px solid rgba(255,255,255,0.10)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28,
        }}>🔍</div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 500, letterSpacing: -0.5, color: '#fff' }}>
            {t('join.not_found')}
          </div>
          <div style={{ marginTop: 8, fontSize: 13, color: 'var(--tx-60)', lineHeight: 1.6,
            maxWidth: 260, margin: '8px auto 0' }}>
            {t('join.no_session')}<br/>{t('join.suggest_create')}
          </div>
        </div>

        {/* Phrase hint */}
        <div style={{
          padding: '8px 16px', borderRadius: 12,
          background: 'rgba(255,255,255,0.04)', border: '0.5px solid rgba(255,255,255,0.08)',
          fontFamily: 'var(--ff-mono)', fontSize: 11, color: 'var(--tx-60)',
          maxWidth: '100%', wordBreak: 'break-all', textAlign: 'center',
        }}>
          {finalHash.slice(0, 8)}…{finalHash.slice(-8)}
        </div>

        <GlassButton primary palette={palette}
          icon={<Icon.Plus size={16} color={p.text} />}
          onClick={() => onCreateInstead && onCreateInstead(value)}>
          {t('join.create_with_phrase')}
        </GlassButton>

        <button onClick={onBack} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 12, color: 'var(--tx-60)', fontFamily: 'inherit', padding: '8px 16px',
        }}>← {t('join.change_phrase')}</button>
      </div>
    </div>
  );

  // ── exists ──
  // PRIVACY (audit fix): peek now answers only {ok, exists} — the server no
  // longer leaks slot counters / online status / timestamps to anyone holding
  // the room hash. The join flow therefore just confirms the room exists and
  // asks for the password; the chat header shows the real participant state
  // once you are inside.
  return (
    <div className="no-scrollbar" style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 18px', overflowY: 'auto' }}>
      <Header />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 20,
        animation: 'welcome-rise 0.4s ease both' }}>

        {/* Status header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
            background: 'rgba(80,180,140,0.14)',
            border: '0.5px solid rgba(123,224,177,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon.Check size={17} color="#7be0b1" />
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 600, color: '#fff', letterSpacing: -0.3 }}>
              {t('join.found')}
            </div>
            <div style={{ fontSize: 11, color: 'var(--tx-60)', marginTop: 2 }}>
              {t('join.enter_your_pwd')}
            </div>
          </div>
        </div>

        {/* Password */}
        <Glass radius={18} padding="12px 14px" strong>
          <div style={{ fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
            textTransform: 'uppercase', marginBottom: 6, fontFamily: 'var(--ff-mono)' }}>
            {t('created.step3.pwd_label')}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon.Lock size={16} color="rgba(255,255,255,0.7)" />
            <input
              type={showPwd ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && valid && onContinue()}
              placeholder={t('join.pwd_placeholder')}
              enterKeyHint="go"
              autoComplete="current-password"
              autoCapitalize="none" autoCorrect="off" spellCheck={false}
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: '#fff', fontSize: 18, fontWeight: 600,
                fontFamily: showPwd ? 'var(--ff-mono)' : 'inherit',
                letterSpacing: showPwd ? 0.5 : 4, padding: '4px 0',
              }}
            />
            <button onClick={() => setShowPwd(v => !v)} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 8, flexShrink: 0,
            }}>
              <Icon.Eye closed={!showPwd} size={16} color="rgba(255,255,255,0.7)" />
            </button>
          </div>
        </Glass>

        <RememberMeToggle palette={palette}
          checked={!!rememberMe}
          onChange={(v) => setRememberMe && setRememberMe(v)} />

        {error && (
          <Glass radius={14} padding="10px 14px">
            <div style={{ fontSize: 12, color: '#ff8a8a', textAlign: 'center' }}>{error}</div>
          </Glass>
        )}

        <GlassButton primary={valid} palette={palette} disabled={!valid}
          icon={valid
            ? <Icon.Arrow size={16} color={p.text} />
            : <Icon.Lock size={14} color="var(--tx-40)" />}
          onClick={onContinue}>
          {busy ? t('join.connecting') : valid ? t('join.connect') : t('join.need_pwd')}
        </GlassButton>
      </div>
    </div>
  );
}

// ─── JoinScreen orchestrator (owner: main-ux) ─────────────────────────────
function JoinScreen({ palette, value, setValue, password, setPassword,
                      rememberMe, setRememberMe,
                      onBack, onContinue, onCreateInstead, busy, error }) {
  const [step, setStep] = React.useState(value ? 2 : 1);
  // If a deep-link pre-filled value, start on step 2
  React.useEffect(() => {
    if (value && step === 1) setStep(2);
  }, []);

  if (step === 1) return (
    <JoinStep1
      palette={palette}
      value={value} setValue={(v) => { setValue(v); }}
      onBack={onBack}
      onNext={() => setStep(2)}
    />
  );
  return (
    <JoinStep2
      palette={palette}
      value={value} password={password} setPassword={setPassword}
      rememberMe={rememberMe} setRememberMe={setRememberMe}
      busy={busy} error={error}
      onBack={() => setStep(1)}
      onContinue={onContinue}
      onCreateInstead={onCreateInstead}
    />
  );
}

// ─────────────────────────────────────────────────────────────
function PasswordScreen({ palette, perspective, password, setPassword, onBack, onContinue }) {
  const p = usePalette(palette);
  // ─── viewport / keyboard handling (owner: keyboard-layout) ───
  // No useViewportHeight() — see CreatedScreen for rationale.
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const [show, setShow] = React.useState(false);
  const strength = Math.min(4, Math.floor(password.length / 3));
  const strengthLabels = t('pwd.strength');
  const strengthLabel = Array.isArray(strengthLabels) ? strengthLabels[strength] : '';
  const valid = password.length >= 4;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 22px 30px', position: 'relative', overflow: 'hidden' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div onClick={onBack} style={{
          width: 44, height: 44, borderRadius: 14,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </div>
        <Logo size={9} palette={palette} />
        <div style={{ width: 44 }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
        <Glass radius={9999} padding="6px 12px">
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', letterSpacing: 0.6,
            textTransform: 'uppercase' }}>
            {t('pwd.step_label')}
          </span>
        </Glass>
      </div>

      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <div style={{ fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 36, lineHeight: 1.05, fontWeight: 400, letterSpacing: -0.6 }}>
          {t('pwd.headline_top')}<br/>
          <span style={{ background: p.accent, WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
            {t('pwd.headline_bottom')}
          </span>
        </div>
        <div style={{ marginTop: 10, fontSize: 13, color: 'rgba(255,255,255,0.55)',
          maxWidth: 260, margin: '10px auto 0', lineHeight: 1.45 }}>
          {t('pwd.subtitle')}
        </div>
      </div>

      <div style={{ marginTop: 26 }}>
        <Glass radius={22} padding="16px 18px" strong>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', letterSpacing: 0.6,
            textTransform: 'uppercase', marginBottom: 6 }}>
            {t('pwd.you_are')} {perspective === 'A' ? `⬤ ${t('pwd.side_a')}` : `○ ${t('pwd.side_b')}`}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon.Lock size={18} color="rgba(255,255,255,0.7)" />
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && valid && onContinue()}
              placeholder={t('pwd.placeholder_old')}
              autoFocus
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: '#fff', fontSize: 22, fontWeight: 600,
                fontFamily: show ? 'Geist Mono, ui-monospace, monospace' : 'inherit',
                letterSpacing: show ? 1 : 6,
                padding: '6px 0',
              }}
            />
            <button onClick={() => setShow(!show)} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 6,
            }}>
              <Icon.Eye closed={!show} size={18} color="rgba(255,255,255,0.7)" />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 4, marginTop: 12 }}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} style={{
                flex: 1, height: 4, borderRadius: 2,
                background: i < strength
                  ? (i < 2 ? '#ff5a5a' : i < 3 ? '#ffb13d' : p.a)
                  : 'rgba(255,255,255,0.08)',
                boxShadow: i < strength ? `0 0 8px ${i < 2 ? '#ff5a5a' : i < 3 ? '#ffb13d' : p.a}80` : 'none',
                transition: 'all 0.3s ease',
              }} />
            ))}
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: 'rgba(255,255,255,0.5)',
            letterSpacing: 0.3, textTransform: 'uppercase' }}>
            {strengthLabel}
          </div>
        </Glass>
      </div>

      <div style={{ marginTop: 14 }}>
        <Glass radius={18} padding="12px 14px">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{
              width: 28, height: 28, borderRadius: 9, flexShrink: 0,
              background: 'rgba(255,150,50,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icon.Flame size={14} color="#ff9a4d" />
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>
              <b style={{ color: '#fff', fontWeight: 600 }}>{t('pwd.warn_strong')}</b> {t('pwd.warn_body')}
            </div>
          </div>
        </Glass>
      </div>

      <div style={{ flex: 1 }} />

      <GlassButton primary={valid} palette={palette} disabled={!valid} onClick={onContinue}
        icon={valid ? <Icon.Arrow size={16} color={p.text} /> : <Icon.Lock size={16} color="rgba(255,255,255,0.5)" />}>
        {valid ? t('pwd.seal_continue') : t('pwd.min_4')}
      </GlassButton>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function WaitingScreen({ palette, perspective, peerSealed }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 22px 30px', position: 'relative' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ width: 38 }} />
        <Logo size={9} palette={palette} />
        <div style={{ width: 38 }} />
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center' }}>

        <div style={{ position: 'relative', width: 240, height: 140, marginBottom: 32 }}>
          <div style={{
            position: 'absolute', top: '50%', left: 20, right: 20, height: 1,
            transform: 'translateY(-50%)',
            background: `linear-gradient(90deg, ${p.a}, ${p.b})`,
            boxShadow: `0 0 12px ${p.a}80`,
          }} />
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              position: 'absolute', top: '50%', width: 6, height: 6, borderRadius: '50%',
              background: '#fff', transform: 'translateY(-50%)',
              boxShadow: `0 0 10px ${p.a}`,
              animation: `scan-x 2s ease-in-out ${i * 0.6}s infinite`,
              left: 30,
            }} />
          ))}
          <style>{`
            @keyframes scan-x {
              0% { transform: translate(0, -50%); opacity: 0; }
              20% { opacity: 1; }
              80% { opacity: 1; }
              100% { transform: translate(170px, -50%); opacity: 0; }
            }
          `}</style>

          {/* my side — sealed */}
          <div style={{
            position: 'absolute', top: '50%', left: 0, transform: 'translateY(-50%)',
            width: 60, height: 60, borderRadius: '50%',
            background: p.accent,
            boxShadow: `0 8px 32px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon.Check size={22} color={p.text} />
          </div>
          {/* partner — sealed or pending */}
          <div style={{
            position: 'absolute', top: '50%', right: 0,
            transform: 'translateY(-50%)',
            width: 60, height: 60,
          }}>
            {peerSealed ? (
              <div style={{
                width: 60, height: 60, borderRadius: '50%',
                background: p.accent,
                boxShadow: `0 8px 32px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon.Check size={22} color={p.text} />
              </div>
            ) : (
              <div style={{
                width: 60, height: 60, borderRadius: '50%',
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                border: '1px dashed rgba(255,255,255,0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                animation: 'pulse-dot 1.8s ease-in-out infinite',
              }}>
                <div style={{
                  width: 18, height: 18, borderRadius: '50%',
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderTopColor: '#fff',
                  animation: 'spin 1s linear infinite',
                }} />
              </div>
            )}
          </div>
        </div>

        <div style={{ fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 28, lineHeight: 1.1, fontWeight: 400, letterSpacing: -0.4,
          textAlign: 'center' }}>
          {t('pwd.waiting.sealed')}<br/>
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>
            {peerSealed ? t('created.opening_session') : t('created.waiting_peer')}
          </span>
        </div>

        <div style={{ marginTop: 16, fontSize: 13, color: 'rgba(255,255,255,0.5)',
          textAlign: 'center', maxWidth: 280, lineHeight: 1.5 }}>
          {t('pwd.waiting.desc')}
        </div>
      </div>

      <Glass radius={18} padding="14px 16px" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 11,
            background: `linear-gradient(135deg, ${p.a}40, ${p.b}40)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon.Ghost size={18} color="#fff" />
          </div>
          <div style={{ flex: 1, fontSize: 12, color: 'rgba(255,255,255,0.7)', lineHeight: 1.4 }}>
            {t('pwd.waiting.hint')}
          </div>
        </div>
      </Glass>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function ShareCodeCard({ palette, hash, phrase, partnerClaimed }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const [copied, setCopied] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  const copyValue = phrase || hash;
  // hash-fragment deep link: the fragment NEVER reaches our origin nor any
  // CDN; only the local browser sees the phrase. Receiving tab parses it on
  // load and pre-fills the join screen.
  const deepLink = (() => {
    const origin = (typeof location !== 'undefined') ? (location.origin + location.pathname) : '';
    return origin + '#join=' + encodeURIComponent(copyValue);
  })();
  const doCopy = () => {
    try { navigator.clipboard && navigator.clipboard.writeText(copyValue); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  const doShare = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Nee2P. session', text: copyValue, url: deepLink });
      else doCopy();
    } catch {}
  };
  return (
    <Glass radius={18} padding="12px 14px" style={{ alignSelf: 'stretch', margin: '0 4px' }} data-share-card>
      <div style={{ fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
        textTransform: 'uppercase', textAlign: 'center', marginBottom: 8,
        fontFamily: "'Geist Mono', monospace" }}>
        {partnerClaimed ? t('sharecard.peer_arrived_pwd') : t('sharecard.send_to_peer')}
      </div>
      {phrase && (
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--tx-100)',
          textAlign: 'center', marginBottom: 8, wordBreak: 'break-word' }}>
          {phrase}
        </div>
      )}
      <HashDisplay hash={hash} palette={palette} />
      <div style={{ marginTop: 10, display: 'flex', gap: 6 }}>
        <button onClick={doCopy}
          style={{
            flex: 1, height: 34, border: 'none', cursor: 'pointer',
            borderRadius: 10, background: 'rgba(255,255,255,0.08)',
            color: '#fff', fontSize: 11, fontWeight: 600, fontFamily: 'inherit',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 0.5px rgba(255,255,255,0.10)',
            letterSpacing: 0.4, textTransform: 'uppercase',
          }}>
          {copied
            ? <><Icon.Check size={12} color={p.a} /> {t('created.copied').toLowerCase()}</>
            : <><Icon.Copy size={12} /> {phrase ? t('sharecard.copy_phrase_short') : t('sharecard.copy_hash_short')}</>}
        </button>
        <button onClick={() => setQrOpen(true)} style={{
          width: 34, height: 34, border: 'none', cursor: 'pointer',
          borderRadius: 10, background: 'rgba(255,255,255,0.08)', color: '#fff',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 0.5px rgba(255,255,255,0.10)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }} title={t('sharecard.show_qr')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8">
            <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M20 14v3M14 20h3M20 20v.01" strokeLinecap="round"/>
          </svg>
        </button>
        <button onClick={doShare} style={{
          width: 34, height: 34, border: 'none', cursor: 'pointer',
          borderRadius: 10, background: 'rgba(255,255,255,0.08)', color: '#fff',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 0.5px rgba(255,255,255,0.10)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 3v13M12 3l-4 4M12 3l4 4M5 14v5a2 2 0 002 2h10a2 2 0 002-2v-5"
              stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {qrOpen && (
        <QrModal palette={palette} value={deepLink} label={phrase || hash} onClose={() => setQrOpen(false)} />
      )}
    </Glass>
  );
}

// QR modal — renders the deep-link via the vendored qrcode-generator lib.
// Showing the URL means scanner-app users land in their browser on the join
// screen with the phrase pre-filled — zero copy-paste handoff.
function QrModal({ palette, value, label, onClose }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!ref.current) return;
    try {
      // qrcode-generator: qrcode(typeNumber, errorCorrectLevel)
      const qr = window.qrcode(0, 'M');
      qr.addData(value);
      qr.make();
      // 8px cells, 4-cell margin, foreground white on transparent
      ref.current.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
      const svg = ref.current.querySelector('svg');
      if (svg) {
        svg.style.width = '100%';
        svg.style.height = 'auto';
        svg.style.background = '#fff';
        svg.style.borderRadius = '14px';
      }
    } catch (e) {
      ref.current.textContent = 'QR render failed';
    }
  }, [value]);
  return (
    <div onPointerDown={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(6,6,10,0.72)', backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      animation: 'fade-up 0.16s ease', padding: 24,
    }}>
      <div onPointerDown={(e) => e.stopPropagation()} style={{
        width: 'calc(100% - 24px)', maxWidth: 320,
        borderRadius: 22, padding: 18,
        background: 'rgba(20,20,28,0.96)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 0.5px rgba(255,255,255,0.10)',
      }}>
        <div style={{ fontSize: 10, color: 'var(--tx-40)', letterSpacing: 1.4,
          textTransform: 'uppercase', textAlign: 'center', marginBottom: 10,
          fontFamily: "'Geist Mono', monospace" }}>
          {t('sharecard.qr_scan_hint')}
        </div>
        <div ref={ref} />
        <div style={{ marginTop: 12, fontSize: 12, color: 'var(--tx-60)',
          textAlign: 'center', wordBreak: 'break-word' }}>
          {label}
        </div>
        <button onClick={onClose} style={{
          width: '100%', marginTop: 14, padding: '10px 14px', border: 'none',
          cursor: 'pointer', borderRadius: 12, background: 'rgba(255,255,255,0.08)',
          color: '#fff', fontSize: 13, fontWeight: 600, fontFamily: 'inherit',
        }}>{t('common.close')}</button>
      </div>
    </div>
  );
}

// URL detector — turn http(s)://... runs into clickable <a>. The rest of the
// message is plain text wrapped in spans (so XSS isn't possible — React
// escapes children).
// IMPORTANT: keep URL_RE INSIDE renderText. As a module-level /g regex it
// retains `lastIndex` across calls — the second call on a shorter string
// silently skips the match, dropping links from every other bubble.
function renderText(text) {
  const URL_RE = /\bhttps?:\/\/[^\s<>"']+[^\s<>"',.!?)]/gi;
  const out = [];
  let last = 0;
  let m;
  while ((m = URL_RE.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <a key={out.length} href={m[0]} target="_blank" rel="noopener noreferrer"
         style={{ color: 'inherit', textDecoration: 'underline',
                  textDecorationColor: 'currentColor', wordBreak: 'break-all' }}>
        {m[0]}
      </a>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// ── Cinny-style "time divider" chip ────────────────────────
// Renders a centered glass pill between two messages when their `at` (client-
// side ingest timestamp) gap is > 10 minutes or they fall on a different day.
// Label format follows Russian-natural phrasing: "сегодня в 03:14",
// "вчера в 21:30", "23 мая, 10:01". `now` is the current ms-since-epoch (used
// only to decide whether the divider's day is "today" / "yesterday").
const TIME_DIVIDER_MS = 10 * 60 * 1000;
// Month names come from the active i18n locale at render time
// (`time.months_genitive`). Falls back to the Russian array if i18n hasn't
// loaded yet — matches the original hard-coded behavior.
const RU_MONTHS_GEN = [
  'января','февраля','марта','апреля','мая','июня',
  'июля','августа','сентября','октября','ноября','декабря',
];
function _months() {
  const i18n = typeof window !== 'undefined' && window.Nee2Pi18n;
  const arr = i18n && i18n.t('time.months_genitive');
  return Array.isArray(arr) ? arr : RU_MONTHS_GEN;
}
function _pad2(n) { return n < 10 ? '0' + n : '' + n; }
function _ymd(ts) {
  const d = new Date(ts);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function formatDividerLabel(ts, now) {
  if (!ts) return '';
  const d = new Date(ts);
  const hhmm = _pad2(d.getHours()) + ':' + _pad2(d.getMinutes());
  const today = _ymd(now);
  const ymd = _ymd(ts);
  if (ymd === today) return _i18nT('time.today_at', 'сегодня в ') + hhmm;
  // Yesterday = today minus one calendar day in local time.
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (ymd === _ymd(y.getTime())) return _i18nT('time.yesterday_at', 'вчера в ') + hhmm;
  return d.getDate() + ' ' + _months()[d.getMonth()] + ', ' + hhmm;
}

// Walk a chronological message list once and tag each item with cluster info:
//   isFirstInCluster   — true if this is the first bubble of a sender run
//   isLastInCluster    — true if this is the last bubble of a sender run
//                        (cluster footer — sender label / time / read receipt)
//   showTimeDivider    — true if we should render a chip BEFORE this message
//                        (gap > 10min from previous, or different calendar day)
// A "cluster" is a chain of consecutive same-side messages with no time
// divider between them. Reactions / replies / blobs still work inside.
// `slotUtil.coerceSlot` is required to normalise legacy 'A'/'B' sides.
function annotateClusters(list, coerceSlot) {
  const n = list.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const m = list[i];
    const prev = i > 0 ? list[i - 1] : null;
    const next = i + 1 < n ? list[i + 1] : null;
    const mSide = coerceSlot(m.side);
    const prevSide = prev ? coerceSlot(prev.side) : null;
    const nextSide = next ? coerceSlot(next.side) : null;
    const mAt = typeof m.at === 'number' ? m.at : 0;
    const prevAt = prev && typeof prev.at === 'number' ? prev.at : 0;
    const nextAt = next && typeof next.at === 'number' ? next.at : 0;
    // A divider FORCES the cluster to break — regardless of side equality.
    const showTimeDivider = !!prev && (
      (mAt && prevAt && (mAt - prevAt) > TIME_DIVIDER_MS) ||
      (mAt && prevAt && _ymd(mAt) !== _ymd(prevAt))
    );
    const breakBefore = !prev || showTimeDivider || prevSide !== mSide;
    const breakAfter  = !next || nextSide !== mSide ||
      (mAt && nextAt && (
        (nextAt - mAt) > TIME_DIVIDER_MS ||
        _ymd(mAt) !== _ymd(nextAt)
      ));
    out[i] = {
      msg: m,
      showTimeDivider,
      isFirstInCluster: breakBefore,
      isLastInCluster: breakAfter,
    };
  }
  return out;
}

// Small local 1-Hz hook. Lives inside each consumer (ChatScreen, ShareScreen)
// instead of in App, so re-rendering the clock no longer re-renders the whole
// app + every chat bubble. Returns Date.now() updated once per second while
// `enabled` is true (default true).
function useNow(enabled = true) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

function ChatScreen({ palette, perspective, groupMax = 2, participants = null,
                       expiresAt, totalSeconds,
                       partnerOnline, partnerClaimed, partnerTyping, paired,
                       messages, sessionHash, sharePhrase, links = {}, onRecover,
                       safetyFingerprint,
                       onSend, onRetry, canAttach, isDirect, onEnablePush, onDelete, onMarkRead, onReact, onBack, banner,
                       blobError = null,
                       onAttach, onVoice, onBlobUrl, uploadProgress = 0,
                       connStatus = 'live',
                       callState = 'idle', callPeer = null,
                       callMuted = false, callOnSpeaker = false, callError = null,
                       callToast = null, callSupported = false,
                       onCall, onAnswerCall, onRejectCall, onHangup,
                       onToggleMute, onToggleSpeaker }) {
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  // Local 1-Hz ticker — only ChatScreen re-renders, not all of App.
  const now = useNow(true);
  const expirySeconds = expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0;
  // Slot helpers exposed by nee2p-app.jsx (Map/coerce/label/hue/friendly).
  // Fall back to letter-based labels when this file is loaded standalone.
  const slotUtil = window.Nee2PSlotUtil || {
    coerceSlot: (v) => (typeof v === 'number' ? v : (v === 'A' ? 0 : v === 'B' ? 1 : null)),
    slotLabel: (n, gm) => (gm === 2 ? (n === 0 ? 'A' : 'B') : t('slot.participant') + ' ' + (n + 1)),
    slotHue: (n) => Math.round(((n || 0) * 137.508) % 360),
    friendlyName: () => '',
  };
  // Convenience for friendly-name lookups against the current session id.
  // sessionHash uniquely identifies the room; both peers compute the same
  // hash, so friendlyName(sessionHash, slotNum) returns a label both see.
  const friendlyFor = (slotNum) => {
    if (slotNum == null || slotNum < 0) return '';
    if (typeof slotUtil.friendlyName !== 'function') return '';
    return slotUtil.friendlyName(sessionHash || '', slotNum) || '';
  };
  const p = usePalette(palette);
  const [pushState, setPushState] = React.useState('idle');
  const [input, setInput] = React.useState('');
  const inputRef = React.useRef(null);
  // Auto-grow the composer textarea to fit its content (1..~5 lines). Runs on
  // every input change AND after send() clears the state, so the field shrinks
  // back. Capped at 120px so a pasted huge blob doesn't swallow the chat.
  React.useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [input]);
  const fileInputRef = React.useRef(null);
  const scrollRef = React.useRef(null);
  const typingTimerRef = React.useRef(null);
  const typingStateRef = React.useRef({ on: false, lastSentAt: 0 });
  // long-press menu: { msg } | null
  const [menuMsg, setMenuMsg] = React.useState(null);
  // safety-numbers modal
  const privacy = window.NeePrivacy.usePrivacy();
  const [checkedKeys, setCheckedKeys] = React.useState({});
  const previousKeys = React.useRef(new Map());
  const [changedKeys, setChangedKeys] = React.useState({});
  React.useEffect(() => {
    for (const fp of safetyFingerprint || []) {
      const old = previousKeys.current.get(fp.slot);
      if (old && old !== fp.hex) {
        setCheckedKeys(prev => ({...prev,[fp.slot]:null}));
        setChangedKeys(prev => ({...prev,[fp.slot]:true}));
      }
      previousKeys.current.set(fp.slot,fp.hex);
    }
  }, [safetyFingerprint]);
  const verifyKey = (fp, match) => {
    if (previousKeys.current.get(fp.slot) !== fp.hex) return;
    setCheckedKeys(prev => ({...prev,[fp.slot]:match ? fp.hex : null}));
    if (match) setChangedKeys(prev => ({...prev,[fp.slot]:false}));
  };
  const [safetyOpen, setSafetyOpen] = React.useState(false);
  // one-time fingerprint nudge — shown once per session when keys are ready
  const [fpNudge, setFpNudge] = React.useState(false);
  const nudgeShown = React.useRef(false);
  React.useEffect(() => {
    if (!safetyFingerprint || nudgeShown.current) return;
    nudgeShown.current = true;
    setFpNudge(true);
    const t = setTimeout(() => setFpNudge(false), 8000);
    return () => clearTimeout(t);
  }, [safetyFingerprint]);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQ, setSearchQ] = React.useState('');
  const searchInputRef = React.useRef(null);
  React.useEffect(() => {
    if (searchOpen) setTimeout(() => searchInputRef.current && searchInputRef.current.focus(), 50);
    else setSearchQ('');
  }, [searchOpen]);
  const longPressRef = React.useRef(null);
  const longPressFiredRef = React.useRef(false);
  // structured reply
  const [replyingTo, setReplyingTo] = React.useState(null);  // msg or null
  // burn-after-read TTL (per-msg). null = no auto-burn. One of 10|60|3600.
  const [burnTtl, setBurnTtl] = React.useState(null);
  const [burnPanelOpen, setBurnPanelOpen] = React.useState(false);
  // invite modal — shows ShareCodeCard as overlay (accessible any time, not just before pairing)
  const [inviteOpen, setInviteOpen] = React.useState(false);
  // Network-diagnostics modal — opens in two scenarios:
  //   • 'pre-flight'   — user clicks the call button, we show the checklist
  //                      first so they can see their side is ok before the
  //                      actual call starts. Confirm → triggers onCall().
  //   • 'post-failure' — user taps "Проверить сеть" inside the failed-call
  //                      overlay; informational only.
  const [diagOpen, setDiagOpen] = React.useState(false);
  const [diagMode, setDiagMode] = React.useState('post-failure');
  // virtualization: render only the last N messages. At 1000+ msgs a typing
  // indicator state change would re-render every bubble; this caps the cost.
  // User can expand via the "Загрузить ещё" button at the top.
  const [renderWindow, setRenderWindow] = React.useState(200);
  const messagesById = React.useMemo(() => {
    const m = new Map();
    for (const x of messages) if (x.id) m.set(x.id, x);
    return m;
  }, [messages]);
  // fullscreen image overlay (click thumb to open)
  const [fullscreenUrl, setFullscreenUrl] = React.useState(null);

  // ── drag-and-drop file attach ──────────────────────────────
  // Dropping files onto the chat surfaces a confirmation modal listing the
  // files (name + size) with "Отправить"/"Отмена". Nothing is uploaded until
  // the user confirms — a stray drop never leaks a file. dragDepthRef counts
  // enter/leave events because the browser fires one leave per child element,
  // which would flicker the overlay off when crossing a bubble boundary.
  const [dragOver, setDragOver] = React.useState(false);
  const dragDepthRef = React.useRef(0);
  const [pendingDrop, setPendingDrop] = React.useState(null); // null | File[]

  // ── voice recording state ─────────────────────────────────
  const [recording, setRecording] = React.useState(null);
  // recording = null | { startMs, elapsed, cancel, dragDx }
  const recRef = React.useRef(null);
  // recRef.current = { mediaRecorder, chunks, stream, startMs, pointerStartX, mime }
  const micStreamRef = React.useRef(null);                 // cached MediaStream
  const [micDenied, setMicDenied] = React.useState(false);
  const [micToast, setMicToast] = React.useState(null);
  const recTimerRef = React.useRef(null);

  // Pick a MediaRecorder mime that the current browser actually supports.
  // Safari (iOS + macOS) does NOT do webm/opus — only mp4/aac. Pick the
  // first match; if none, hand MediaRecorder the empty string (browser
  // default) and trust it to produce SOMETHING playable.
  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/mp4',
      'audio/aac',
      'audio/ogg;codecs=opus',
    ];
    for (const c of candidates) {
      try { if (MediaRecorder.isTypeSupported(c)) return c; } catch {}
    }
    return '';
  }

  // Acquire (or reuse cached) microphone stream. Only prompts once per
  // ChatScreen mount; cached stream is released on unmount.
  async function ensureMicStream() {
    if (micStreamRef.current) return micStreamRef.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = s;
      setMicDenied(false);
      return s;
    } catch (e) {
      setMicDenied(true);
      setMicToast(t('call.err.mic_denied'));
      setTimeout(() => setMicToast(null), 2500);
      throw e;
    }
  }

  // Release the mic stream on unmount so the OS-level red dot goes away.
  React.useEffect(() => () => {
    try {
      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getTracks()) t.stop();
        micStreamRef.current = null;
      }
    } catch {}
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
  }, []);

  // Keyboard-aware scroll: on iOS Safari the soft keyboard slides in over
  // 350–500ms and shrinks visualViewport.height. Whenever that height drops
  // (keyboard up), pull the focused input into view. Falls back to the
  // setTimeout in input.onFocus when visualViewport isn't available.
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    let lastH = vv.height;
    const onResize = () => {
      const h = vv.height;
      const shrunk = h < lastH - 40; // ignore noise; ~40px == keyboard event
      lastH = h;
      if (!shrunk) return;
      const active = document.activeElement;
      const ours = inputRef.current;
      if (active && ours && active === ours) {
        try { ours.scrollIntoView({ block: 'nearest' }); } catch {}
      }
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  // A receipt requires a decrypted bubble in the visible part of the chat.
  // A later bubble never implies that an earlier one was read.
  React.useEffect(() => {
    const root = scrollRef.current;
    if (!root || !onMarkRead || privacy.locked || privacy.open || safetyOpen) return;
    const byId = new Map(messages.map(m => [m.id, m]));
    const visible = new Set();
    const mark = () => {
      if (document.visibilityState !== 'visible' || document.body.classList.contains('privacy-cover')) return;
      for (const id of visible) {
        const msg = byId.get(id);
        if (msg) onMarkRead(msg);
      }
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = entry.target.dataset.incoming;
        if (entry.isIntersecting && entry.intersectionRect.height > 0) visible.add(id);
        else visible.delete(id);
      }
      mark();
    }, {root});
    root.querySelectorAll('[data-incoming]').forEach(node => observer.observe(node));
    document.addEventListener('visibilitychange', mark);
    window.addEventListener('focus',mark);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', mark);
      window.removeEventListener('focus',mark);
    };
  }, [messages, onMarkRead, privacy.locked, privacy.open, safetyOpen]);

  const openMenu = (msg) => {
    setMenuMsg(msg);
    if (navigator.vibrate) { try { navigator.vibrate(10); } catch {} }
  };
  const closeMenu = () => setMenuMsg(null);

  const onMsgPointerDown = (msg) => () => {
    longPressFiredRef.current = false;
    clearTimeout(longPressRef.current);
    longPressRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      openMenu(msg);
    }, 450);
  };
  const onMsgPointerEnd = () => {
    clearTimeout(longPressRef.current);
  };
  const onMsgPointerCancel = () => {
    clearTimeout(longPressRef.current);
  };
  const onMsgContextMenu = (msg) => (e) => {
    e.preventDefault();
    openMenu(msg);
  };

  const quoteMessage = (msg) => {
    setReplyingTo(msg);
    closeMenu();
    setTimeout(() => inputRef.current && inputRef.current.focus(), 50);
  };
  const cancelReply = () => setReplyingTo(null);
  const deleteMessage = (msg) => {
    if (onDelete) onDelete(msg.id);
    closeMenu();
  };

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, partnerTyping]);

  // Debounced typing signal: only send `true` once per ~1s; always send `false`
  // when the user stops or sends. Avoids one PUT per keystroke (which used to
  // saturate the browser's per-host connection cap).
  const sendTyping = (on) => {
    if (!window.__nee2pTypingSend) return;
    const now = Date.now();
    const st = typingStateRef.current;
    if (on) {
      if (!st.on || now - st.lastSentAt > 4000) {
        st.on = true; st.lastSentAt = now;
        window.__nee2pTypingSend(true);
      }
    } else {
      if (st.on) {
        st.on = false; st.lastSentAt = now;
        window.__nee2pTypingSend(false);
      }
    }
  };

  const hh = String(Math.floor(expirySeconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((expirySeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(expirySeconds % 60).padStart(2, '0');
  const lowTime = expirySeconds < 600;

  // For 2-party rooms we still show a single avatar with the peer's letter.
  // For groups we show a row of peer letters / numbers in the header instead.
  const isGroup = groupMax > 2;
  const partnerSlotNum = perspective === 0 ? 1 : 0;
  const live = connStatus === 'live';
  const link = links[partnerSlotNum];
  const ready = live && partnerOnline && link === 'ready';
  const recovering = Object.values(links).includes('recovering');
  const partnerKey = safetyFingerprint?.find(fp=>fp.slot === partnerSlotNum);
  const verified = partnerKey && checkedKeys[partnerSlotNum] === partnerKey.hex;
  const anyChanged = Object.values(changedKeys).some(Boolean);
  const linkLabel = !live ? (connStatus === 'lost' ? t('chat.lost') : t('chat.restoring'))
    : !partnerOnline ? (partnerClaimed ? t('chat.offline') : t('chat.waiting'))
    : changedKeys[partnerSlotNum] ? t('privacy.changed')
    : ready && verified ? t('privacy.verified')
    : ready ? (partnerTyping ? t('chat.typing') : t('chat.secure'))
    : link === 'legacy' ? t('chat.legacy')
    : link === 'recovering' ? t('chat.restoring') : t('chat.connecting');
  const partnerLetter = isGroup
    ? null
    : slotUtil.slotLabel(partnerSlotNum, groupMax);
  // OnionShare-style friendly display name for the OTHER side of a 2-party
  // chat. Both peers compute the same name from (sessionHash, slotNum), so no
  // sync needed. Empty string until sessionHash is available (during handshake).
  const partnerFriendly = isGroup ? '' : friendlyFor(partnerSlotNum);

  const send = () => {
    if (!input.trim()) return;
    onSend(input.trim(), {
      replyTo: replyingTo?.id || null,
      ttlSecAfterRead: burnTtl || null,
    });
    setInput('');
    setReplyingTo(null);
    // burnTtl stays "sticky" so multiple disappearing messages in a row don't
    // require re-tapping the chip. User taps "выкл" to disable.
    clearTimeout(typingTimerRef.current);
    sendTyping(false);
  };

  // ── attachments ─────────────────────────────────────────
  const onPaperclip = () => {
    if (!fileInputRef.current) return;
    fileInputRef.current.value = '';     // allow picking the same file twice
    fileInputRef.current.click();
  };
  const onFilePicked = async (e) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      if (onAttach) {
        try { await onAttach(f); } catch (err) { console.warn('attach failed', err); }
      }
    }
  };

  // ── drag-and-drop attach ──────────────────────────────────
  // Count enter/leave transitions because dragenter/dragleave fire once per
  // child element; without a depth counter the overlay would flicker off
  // whenever the cursor crosses a message bubble inside the drop zone.
  const onDragEnter = (e) => {
    if (!onAttach) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragOver(true);
  };
  const onDragOver = (e) => {
    if (!onAttach) return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = (e) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragOver(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragOver(false);
    if (!onAttach) return;
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (files.length === 0) return;
    // Surface the confirmation modal; nothing is uploaded until the user
    // explicitly accepts, so an accidental drop can't leak a file.
    setPendingDrop(files);
  };
  // User confirmed: send every pending file via the same onAttach path the
  // paperclip button uses, then close the modal.
  const confirmPendingDrop = async () => {
    const files = pendingDrop || [];
    setPendingDrop(null);
    for (const f of files) {
      if (onAttach) {
        try { await onAttach(f); } catch (err) { console.warn('attach failed', err); }
      }
    }
  };
  const cancelPendingDrop = () => setPendingDrop(null);

  // ── voice recording ─────────────────────────────────────
  // 32-sample RMS waveform across the recorded buffer.
  async function computeWaveform(arrayBuf, mime) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return [];
      const tmp = new AC();
      const decoded = await tmp.decodeAudioData(arrayBuf.slice(0));
      tmp.close();
      const ch = decoded.getChannelData(0);
      const N = 32;
      const out = new Array(N).fill(0);
      const block = Math.max(1, Math.floor(ch.length / N));
      let max = 0;
      for (let i = 0; i < N; i++) {
        let sum = 0;
        const start = i * block;
        const end = Math.min(ch.length, start + block);
        for (let j = start; j < end; j++) sum += ch[j] * ch[j];
        const rms = Math.sqrt(sum / Math.max(1, end - start));
        out[i] = rms;
        if (rms > max) max = rms;
      }
      // normalize to 0..1
      if (max > 0) for (let i = 0; i < N; i++) out[i] = out[i] / max;
      return out.map(v => Math.round(v * 100) / 100);
    } catch (e) {
      return [];
    }
  }

  const startRecording = async () => {
    if (recRef.current) return;          // already recording
    try {
      const stream = await ensureMicStream();
      const mime = pickRecorderMime();
      const opts = mime ? { mimeType: mime } : undefined;
      const mr = new MediaRecorder(stream, opts);
      const chunks = [];
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      const ctx = { mediaRecorder: mr, chunks, stream, startMs: Date.now(),
                    pointerStartX: 0, mime: mime || (mr.mimeType || 'audio/webm'),
                    cancelled: false };
      recRef.current = ctx;
      mr.start();
      setRecording({ startMs: ctx.startMs, elapsed: 0, dragDx: 0, cancel: false });
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      recTimerRef.current = setInterval(() => {
        setRecording(r => r ? { ...r, elapsed: Date.now() - r.startMs } : r);
      }, 200);
    } catch (e) {
      // ensureMicStream toasts already; nothing else to do.
    }
  };

  const finishRecording = async (commit) => {
    const ctx = recRef.current;
    if (!ctx) return;
    recRef.current = null;
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
    const wasRecording = ctx.mediaRecorder.state !== 'inactive';
    const stopPromise = wasRecording ? new Promise(res => {
      ctx.mediaRecorder.addEventListener('stop', res, { once: true });
    }) : Promise.resolve();
    try { if (wasRecording) ctx.mediaRecorder.stop(); } catch {}
    await stopPromise;
    // Release the mic now that the recorder is stopped — otherwise iOS keeps
    // the OS-level mic indicator lit until ChatScreen unmounts (the stream was
    // cached for reuse and only stopped on unmount). Re-acquired on the next
    // recording; getUserMedia won't re-prompt once granted this session.
    try {
      if (micStreamRef.current) {
        for (const tr of micStreamRef.current.getTracks()) tr.stop();
        micStreamRef.current = null;
      }
    } catch {}
    setRecording(null);
    if (!commit) return;
    const blob = new Blob(ctx.chunks, { type: ctx.mime });
    const durationMs = Date.now() - ctx.startMs;
    if (blob.size < 256 || durationMs < 350) return;       // discard tap-noise
    const arrayBuf = await blob.arrayBuffer();
    const waveform = await computeWaveform(arrayBuf, ctx.mime);
    if (onVoice) {
      try { await onVoice(arrayBuf, ctx.mime, durationMs, waveform); }
      catch (e) { console.warn('sendVoice failed', e); }
    }
  };

  // Pointer-down on mic = start recording. Pointer-move tracks dx for the
  // slide-to-cancel UI. Pointer-up = commit unless dragged left >80px.
  const onMicPointerDown = (e) => {
    if (recRef.current) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    const startX = e.clientX;
    recRef.current = null;                                 // cleared inside startRecording on success
    startRecording().then(() => {
      const ctx = recRef.current;
      if (ctx) ctx.pointerStartX = startX;
    });
  };
  const onMicPointerMove = (e) => {
    const ctx = recRef.current;
    if (!ctx) return;
    const dx = e.clientX - ctx.pointerStartX;
    setRecording(r => r ? { ...r, dragDx: dx, cancel: dx < -80 } : r);
  };
  const onMicPointerUp = (e) => {
    const ctx = recRef.current;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (!ctx) { setRecording(null); return; }
    const dx = e.clientX - ctx.pointerStartX;
    finishRecording(dx >= -80);
  };
  const onMicPointerCancel = (e) => {
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (recRef.current) finishRecording(false);
    else setRecording(null);
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>

      <div style={{ position: 'relative', zIndex: 5, paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
        <div style={{
          position: 'relative', margin: '0 10px',
          borderRadius: 24, overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute', inset: 0, borderRadius: 24,
            backdropFilter: 'blur(40px) saturate(180%)',
            WebkitBackdropFilter: 'blur(40px) saturate(180%)',
            background: 'var(--lens)',
            boxShadow: 'var(--rim)',
          }} />
          <div className="chat-toolbar" style={{ position: 'relative', padding: '12px 14px', display: 'flex',
            alignItems: 'center', gap: 12 }}>

            <button aria-label={t('common.back')} onClick={onBack} style={{ border: 0, width: 40, height: 40, borderRadius: 12,
              background: 'rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
              <Icon.Arrow size={14} color="#fff" dir="left" />
            </button>

            {isGroup ? (
              // Group header: a row of small participant chips, max 4 visible
              // + "+N" overflow badge. Each chip carries its own online dot.
              (() => {
                const ppl = Array.isArray(participants) ? participants : [];
                const visible = ppl.slice(0, 4);
                const overflow = Math.max(0, ppl.length - visible.length);
                const onlineCount = ppl.filter(x => live && x.online && links[x.slot] === 'ready').length;
                const typingPeer = ppl.find(x => live && x.typing && links[x.slot] === 'ready');
                return (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {visible.map(pp => (
                        <div key={pp.slot} style={{ position: 'relative' }}>
                          <div style={{
                            width: 30, height: 30, borderRadius: '50%',
                            background: `linear-gradient(135deg, hsl(${pp.hue} 70% 55%), hsl(${(pp.hue + 30) % 360} 70% 45%))`,
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.25)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontFamily: 'Geist Mono, ui-monospace, monospace',
                            fontWeight: 700, fontSize: 12, color: '#fff',
                          }} title={pp.friendly ? (pp.friendly + ' · ' + pp.label) : pp.label}>{pp.slot + 1}</div>
                          <div style={{ position: 'absolute', bottom: -1, right: -1,
                            width: 9, height: 9, borderRadius: '50%',
                            background: '#06050c',
                            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <StatusDot online={live && pp.online && links[pp.slot] === 'ready' && !changedKeys[pp.slot]} size={6} />
                          </div>
                        </div>
                      ))}
                      {overflow > 0 && (
                        <div style={{
                          width: 30, height: 30, borderRadius: '50%',
                          background: 'rgba(255,255,255,0.08)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontFamily: 'Geist Mono, ui-monospace, monospace',
                          fontWeight: 700, fontSize: 11, color: 'rgba(255,255,255,0.8)',
                          border: '0.5px solid rgba(255,255,255,0.12)',
                        }}>+{overflow}</div>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', lineHeight: 1.1 }}>
                        {t('chat.group_label')} · {groupMax}
                      </div>
                      <div style={{ fontSize: 11, color: onlineCount > 0 ? '#3dff9a' : 'rgba(255,255,255,0.5)',
                        lineHeight: 1.2, marginTop: 2, letterSpacing: 0.2,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {typingPeer
                          ? `${typingPeer.friendly || typingPeer.label} ${t('chat.typing')}…`
                          : t('chat.ready_count') + ' ' + onlineCount + ' / ' + ppl.length}
                      </div>
                    </div>
                  </>
                );
              })()
            ) : (
              <>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: '50%',
                    background: `linear-gradient(135deg, ${p.b}, ${p.a})`,
                    boxShadow: `0 4px 16px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: 'Geist Mono, ui-monospace, monospace', fontWeight: 700, fontSize: 17, color: '#fff',
                  }}>{partnerLetter}</div>
                  <div style={{ position: 'absolute', bottom: -1, right: -1,
                    width: 12, height: 12, borderRadius: '50%',
                    background: '#06050c',
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <StatusDot online={ready && !anyChanged} size={8} />
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', lineHeight: 1.1,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    title={partnerFriendly ? (partnerFriendly + ' · ' + partnerLetter) : ('anonymous · ' + partnerLetter)}>
                    {partnerFriendly || ('anonymous · ' + partnerLetter)}
                  </div>
                  <div className={anyChanged ? 'link-state key-changed':'link-state'} role="status" data-state={ready ? 'ready' : !live ? connStatus : link || 'waiting'}>
                    {linkLabel}
                  </div>
                </div>
              </>
            )}

            <div className="chat-tools" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {!isDirect && <button className="restore-link" onClick={onRecover}
                aria-label={t('chat.restore')} title={t('chat.restore')}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>
                </svg>
              </button>}
              {/* Call button — visible when at least one peer is in the room.
                  Dimmed (not disabled) when peer appears offline: online state
                  comes from server-side SSE which can be stale for ~30s. Better
                  to let the user try than block them with bad data. The 45s
                  outgoing-call timeout handles the truly-offline case.
                  MVP is 2-party audio; group calls TBD. */}
              {!isGroup && partnerClaimed && callSupported && (callState === 'idle' || callState === 'ended' || callState === 'failed') && (
                <button onClick={() => { if (confirm(t('chat.call_privacy'))) { setDiagMode('pre-flight'); setDiagOpen(true); } }}
                  title={partnerOnline ? t('chat.call') : t('chat.call_offline_hint')}
                  aria-label={t('chat.call')}
                  style={{
                    width: 40, height: 40, borderRadius: 12, padding: 0, border: 'none',
                    background: 'rgba(80,180,140,0.18)',
                    boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.4)',
                    cursor: 'pointer',
                    opacity: partnerOnline ? 1 : 0.55,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M5 4c0-.6.4-1 1-1h3.3c.5 0 .9.3 1 .8l1 4.2c.1.5-.1 1-.5 1.2l-2 1.2c1.2 2.5 3.2 4.5 5.7 5.7l1.2-2c.3-.4.8-.6 1.3-.5l4.2 1c.5.1.8.5.8 1V19c0 .6-.4 1-1 1h-2C9.5 20 4 14.5 4 7V5z"
                      stroke="#7be0b1" strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
                  </svg>
                </button>
              )}
              {/* Invite button — always visible, opens ShareCodeCard as overlay */}
              {!isDirect && <button onClick={() => setInviteOpen(true)}
                title={t('chat.invite_title')}
                aria-label={t('chat.invite')}
                style={{
                  width: 40, height: 40, borderRadius: 12, padding: 0, border: 'none',
                  background: 'rgba(255,255,255,0.06)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="9" cy="7" r="4" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8"/>
                  <path d="M2 21c0-4 3-6 7-6" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8" strokeLinecap="round"/>
                  <path d="M19 13v6M16 16h6" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </button>}
              {/*
                Safety-numbers button. Opens a modal with the 12-word
                fingerprint computed in app.jsx from both sides' ECDH + KEM
                public keys. Greyed-out (but still clickable) when the
                fingerprint isn't ready yet so the user can see we're
                computing.
              */}
              <button
                onClick={() => { setSafetyOpen(true); setFpNudge(false); }}
                title={t('chat.security')}
                aria-label={t('chat.security')}
                style={{
                  width: 40, height: 40, borderRadius: 12, padding: 0,
                  border: '0.5px solid rgba(255,255,255,0.12)',
                  boxShadow: fpNudge ? '0 0 0 1px #7be0b1' : 'none',
                  background: safetyFingerprint
                    ? 'rgba(80,180,140,0.18)'
                    : 'rgba(255,255,255,0.06)',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Icon.Shield size={14} color={safetyFingerprint ? '#7be0b1' : 'rgba(255,255,255,0.6)'} />
              </button>

              {/* Local search — opens an inline filter input above the message
                  list. Everything is already decrypted in memory; no server
                  round-trip needed, search stays private. */}
              <button
                onClick={() => setSearchOpen(v => !v)}
                title={t('chat.search_title')}
                aria-label={t('chat.search')}
                style={{
                  width: 40, height: 40, borderRadius: 12, padding: 0,
                  border: '0.5px solid rgba(255,255,255,0.12)',
                  background: searchOpen ? 'rgba(122,154,223,0.22)' : 'rgba(255,255,255,0.06)',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="6" stroke="rgba(255,255,255,0.85)" strokeWidth="1.8"/>
                  <path d="M16 16l4 4" stroke="rgba(255,255,255,0.85)" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </button>

              <div style={{
                position: 'relative', borderRadius: 12, overflow: 'hidden',
                padding: '6px 10px',
              }}>
                <div style={{
                  position: 'absolute', inset: 0, borderRadius: 12,
                  background: lowTime
                    ? 'linear-gradient(135deg, rgba(255,90,90,0.25), rgba(255,150,50,0.15))'
                    : 'rgba(255,255,255,0.08)',
                  border: '0.5px solid rgba(255,255,255,0.12)',
                  boxShadow: lowTime ? '0 0 16px rgba(255,90,90,0.3)' : 'none',
                }} />
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Icon.Flame size={12} color={lowTime ? '#ff7a4d' : '#fff'} />
                  <div style={{ fontFamily: 'var(--ff-mono)', fontWeight: 700,
                    fontSize: 12, color: lowTime ? '#ffb088' : '#fff', letterSpacing: -0.2 }}>
                    {hh}:{mm}:{ss}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '8px 22px 4px' }}>
          <div style={{
            height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)',
            overflow: 'hidden', position: 'relative',
          }}>
            <div style={{
              position: 'absolute', top: 0, left: 0, bottom: 0,
              width: `${Math.max(2, (expirySeconds / Math.max(1, totalSeconds || 86400)) * 100)}%`,
              background: lowTime
                ? 'linear-gradient(90deg, #ff5a5a, #ff9a4d)'
                : p.accent,
              boxShadow: `0 0 8px ${lowTime ? '#ff5a5a' : p.a}`,
              borderRadius: 2,
              transition: 'width 1s linear',
            }} />
          </div>
        </div>

        {anyChanged && <button className="key-warning" onClick={()=>setSafetyOpen(true)}>
          {t('privacy.changed')} · {t('privacy.review')}
        </button>}
        {(!live || recovering) && (
          <div className="reconnect-bar" role="status">
            <span>{!live ? (connStatus === 'lost' ? t('chat.conn_lost') : t('chat.conn_unstable'))
              : t('chat.recover_keys')}</span>
            {!isDirect && <button onClick={onRecover}>{t('chat.restore')}</button>}
          </div>
        )}

        {onEnablePush && window.Notification?.permission === 'default' && pushState === 'idle' && (
          <div className="push-offer">
            <button onClick={async () => {
              setPushState('asking');
              setPushState(await onEnablePush() ? 'enabled' : 'failed');
            }}>{t('chat.push')}</button>
            <button aria-label={t('common.hide')} onClick={() => setPushState('hidden')}>×</button>
          </div>
        )}
        {pushState === 'failed' && <div role="status" className="push-offer">{t('chat.push_failed')}</div>}
        {banner && (
          <div style={{ padding: '4px 16px 0' }}>
            <Glass radius={14} padding="8px 12px">
              <div style={{ fontSize: 11, color: 'var(--tx-80)', textAlign: 'center', letterSpacing: 0.2 }}>
                {banner}
              </div>
            </Glass>
          </div>
        )}

        {blobError && (
          <div style={{ padding: '4px 16px 0' }}>
            <div style={{
              padding: '8px 12px', borderRadius: 14, textAlign: 'center',
              background: 'rgba(210, 70, 70, 0.18)',
              boxShadow: 'inset 0 0 0 0.5px rgba(255, 140, 140, 0.35)',
              color: '#ff9a9a', fontSize: 11, letterSpacing: 0.2,
            }}>{blobError}</div>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="no-scrollbar"
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        style={{
        flex: 1, overflowY: 'auto', padding: '14px 16px 16px',
        display: 'flex', flexDirection: 'column', gap: 8,
        position: 'relative', zIndex: 1,
      }}>
        {dragOver && (
          <div style={{
            position: 'absolute', inset: 8, borderRadius: 18, zIndex: 50,
            border: '2px dashed ' + (p.glow || '#7c5cff'),
            background: 'rgba(124,92,255,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'none',
          }}>
            <div style={{
              padding: '14px 22px', borderRadius: 16,
              background: 'rgba(20,18,28,0.92)',
              boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.14), 0 12px 36px rgba(0,0,0,0.5)',
              color: '#fff', fontSize: 14, fontWeight: 600, letterSpacing: 0.3,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <Icon.Plus size={16} color={p.glow || '#7c5cff'} />
              <span>{t('drop.hint')}</span>
            </div>
          </div>
        )}
        <div style={{ alignSelf: 'center', marginBottom: 6 }}>
          <Glass radius={9999} padding="6px 12px">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11,
              color: 'rgba(255,255,255,0.55)', letterSpacing: 0.4 }}>
              <Icon.Lock size={11} color="rgba(255,255,255,0.55)" />
              <span>{t('chat.session_open')}</span>
              <span style={{ fontFamily: "'Geist Mono', monospace", letterSpacing: 0.5,
                color: 'rgba(255,255,255,0.4)' }}>
                {sessionHash ? `${sessionHash.slice(0,4)}…${sessionHash.slice(-4)}` : ''}
              </span>
            </div>
          </Glass>
        </div>

        {!paired && sessionHash && (
          <ShareCodeCard
            palette={palette}
            hash={sessionHash}
            phrase={sharePhrase}
            partnerClaimed={partnerClaimed}
          />
        )}

        {searchOpen && (
          <div style={{
            position: 'sticky', top: 0, zIndex: 4,
            margin: '0 0 6px', padding: '8px 10px',
            borderRadius: 14, background: 'rgba(20,20,28,0.85)',
            backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 0 0 0.5px rgba(255,255,255,0.10)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="6" stroke="var(--tx-60)" strokeWidth="1.8"/>
              <path d="M16 16l4 4" stroke="var(--tx-60)" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
            <input
              ref={searchInputRef}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setSearchOpen(false)}
              placeholder={t('chat.search_placeholder')}
              autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: '#fff', fontSize: 14, fontFamily: 'inherit',
              }}
            />
            {searchQ && (
              <span style={{ fontSize: 11, color: 'var(--tx-60)', fontFamily: "'Geist Mono', monospace" }}>
                {messages.filter(m => (m.text || '').toLowerCase().includes(searchQ.toLowerCase())).length}
              </span>
            )}
            <button onClick={() => setSearchOpen(false)} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--tx-60)', fontSize: 14, padding: 4,
            }}>×</button>
          </div>
        )}

        {/* "Load more" header — only when there are unrendered older msgs and
            we're not in search (search has its own globally-filtered view). */}
        {!searchQ && messages.length > renderWindow && (
          <div style={{ alignSelf: 'center', margin: '4px 0 8px' }}>
            <button
              type="button"
              onClick={() => setRenderWindow(w => w + 200)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: 'none',
                color: 'var(--tx-80)',
                fontSize: 12,
                letterSpacing: 0.2,
                padding: '6px 14px',
                borderRadius: 999,
                cursor: 'pointer',
                fontFamily: 'inherit',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 0 0 0.5px rgba(255,255,255,0.10)',
              }}
            >
              {t('chat.load_more')} ({messages.length - renderWindow})
            </button>
          </div>
        )}

        {/* Cluster-aware messages render (Cinny-style "folds"):
            - Consecutive same-sender messages with <10min gap are grouped.
            - Sender label / read receipt / timestamp show only on the LAST
              bubble of a cluster. Inner bubbles get tighter vertical gap +
              fully-rounded corners. Tail corner only on the LAST bubble.
            - Inner bubbles expose their HH:MM only on desktop :hover via the
              .nee2p-cluster-row CSS rule below; the last bubble always shows.
            - Time-divider chip ("сегодня в 03:14") rendered before any
              message whose gap from the previous is > 10min or whose calendar
              day differs. */}
        <style>{`
          .nee2p-cluster-row .nee2p-inner-time { opacity: 0; transition: opacity 0.15s ease; }
          @media (hover: hover) { .nee2p-cluster-row:hover .nee2p-inner-time { opacity: 0.7; } }
        `}</style>
        {(() => {
          const baseList = searchQ
            ? messages.filter(m => (m.text || '').toLowerCase().includes(searchQ.toLowerCase()))
            : (messages.length > renderWindow ? messages.slice(-renderWindow) : messages);
          const annotated = annotateClusters(baseList, slotUtil.coerceSlot);
          const nodes = [];
          for (let i = 0; i < annotated.length; i++) {
            const { msg: m, showTimeDivider, isFirstInCluster, isLastInCluster } = annotated[i];
            const sideNum = slotUtil.coerceSlot(m.side);
            const mine = sideNum !== null && sideNum === perspective;
            const senderLabel = sideNum !== null ? slotUtil.slotLabel(sideNum, groupMax) : '';
            const senderFriendly = sideNum !== null ? friendlyFor(sideNum) : '';
            const senderHue = sideNum !== null ? slotUtil.slotHue(sideNum) : 0;
            // Tighter vertical gap WITHIN a cluster; first-of-cluster keeps the
            // surrounding gap from the parent flex `gap: 8` and adds nothing.
            const tightTop = !isFirstInCluster ? -6 : 0;   // pulls bubbles closer
            // Round the bottom-tail corner only on the LAST bubble of the
            // cluster (Cinny semantic: the tail "points" to the sender side
            // and lives on the most recent message of the run).
            const showTail = isLastInCluster;
            if (showTimeDivider && m.at) {
              nodes.push(
                <div key={'div-' + (m.id || i)} style={{
                  alignSelf: 'center', margin: '6px 0',
                }}>
                  <Glass radius={9999} padding="4px 12px">
                    <div style={{
                      fontSize: 10, letterSpacing: 0.4,
                      color: 'rgba(255,255,255,0.55)',
                      fontFamily: "'Geist Mono', monospace",
                    }}>{formatDividerLabel(m.at, now)}</div>
                  </Glass>
                </div>
              );
            }
            nodes.push((
            <div key={m.id || i}
              className="nee2p-cluster-row"
              data-incoming={!mine && !m.undecryptable ? m.id : undefined}
              style={{
                display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start',
                marginTop: tightTop,
                animation: isLastInCluster ? 'fade-up 0.3s ease' : 'none',
              }}>
              <div
                onPointerDown={onMsgPointerDown(m)}
                onPointerUp={onMsgPointerEnd}
                onPointerLeave={onMsgPointerCancel}
                onPointerCancel={onMsgPointerCancel}
                onContextMenu={onMsgContextMenu(m)}
                onClickCapture={(e) => {
                  // suppress link click that fires right after a long-press
                  if (longPressFiredRef.current) {
                    e.preventDefault(); e.stopPropagation();
                    longPressFiredRef.current = false;
                  }
                }}
                style={{
                  maxWidth: '78%', position: 'relative',
                  padding: '10px 14px',
                  borderRadius: 22,
                  // Tail corner only on the LAST bubble of a cluster. Inner
                  // bubbles keep all four corners rounded — the cluster reads
                  // as a single "speech blob" with a single tail at the end.
                  borderBottomRightRadius: (mine && showTail) ? 6 : 22,
                  borderBottomLeftRadius: (!mine && showTail) ? 6 : 22,
                  background: mine ? p.accent : 'rgba(255,255,255,0.07)',
                  backdropFilter: mine ? 'none' : 'blur(24px) saturate(180%)',
                  WebkitBackdropFilter: mine ? 'none' : 'blur(24px) saturate(180%)',
                  boxShadow: mine
                    ? `0 6px 18px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 0.5px rgba(255,255,255,0.08)',
                  color: mine ? p.text : '#fff', fontSize: 15, lineHeight: 1.35,
                  letterSpacing: -0.1, wordBreak: 'break-word', overflowWrap: 'anywhere',
                  cursor: 'default', userSelect: 'none',
                }}>
                {/* Group: color-coded sender label — only on the LAST bubble
                    of an incoming cluster (Cinny "footer" semantic). Inner
                    incoming bubbles get NO sender label so the run reads as
                    one continuous turn. */}
                {isGroup && !mine && senderLabel && isLastInCluster && (
                  <div style={{
                    fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase',
                    fontFamily: "'Geist Mono', monospace",
                    marginBottom: 4,
                    color: `hsl(${senderHue} 80% 75%)`,
                    opacity: 0.95,
                  }} title={senderFriendly ? (senderFriendly + ' · ' + senderLabel) : senderLabel}>
                    {senderFriendly || senderLabel}
                  </div>
                )}
                {m.replyTo && (() => {
                  const orig = messagesById.get(m.replyTo);
                  const origSideNum = orig ? slotUtil.coerceSlot(orig.side) : null;
                  const isMineQuote = origSideNum !== null && origSideNum === perspective;
                  return (
                    <div onClick={() => {
                      if (!orig) return;
                      const node = document.querySelector(`[data-mid="${m.replyTo}"]`);
                      if (node) node.scrollIntoView({behavior:'smooth', block:'center'});
                    }} style={{
                      marginBottom: 6, padding: '6px 8px',
                      borderRadius: 10,
                      borderLeft: `2px solid ${mine ? 'rgba(0,0,0,0.35)' : p.a}`,
                      background: mine ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)',
                      fontSize: 12, lineHeight: 1.3, cursor: orig ? 'pointer' : 'default',
                      maxHeight: 48, overflow: 'hidden',
                    }}>
                      <div style={{ fontSize: 9.5, letterSpacing: 0.5, textTransform: 'uppercase',
                        fontFamily: "'Geist Mono', monospace",
                        opacity: 0.6, marginBottom: 2 }}>
                        {orig ? (isMineQuote ? t('chat.reply_mine_to_mine') : t('chat.reply_plain')) : t('chat.reply_plain')}
                      </div>
                      <div style={{
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        opacity: 0.85,
                      }}>
                        {orig ? (orig.text || '').slice(0, 100) : t('chat.msg_deleted')}
                      </div>
                    </div>
                  );
                })()}
                {m.blob && (
                  <BlobBubble
                    msg={m}
                    palette={palette}
                    mine={mine}
                    onBlobUrl={onBlobUrl}
                    onOpenFullscreen={(url) => setFullscreenUrl(url)}
                  />
                )}
                {(m.text || (!m.blob)) && (
                  <div data-mid={m.id} style={{ whiteSpace: 'pre-wrap', paddingRight: m.expireSecAfterRead ? 18 : 0 }}>{renderText(m.text)}</div>
                )}
                {/* Burning-message badge: shown on any msg that carries a TTL.
                    Pinned to the top-right corner of the bubble. */}
                {m.expireSecAfterRead && (
                  <span style={{
                    position: 'absolute', top: 4, right: 6,
                    fontSize: 10, lineHeight: 1,
                    opacity: 0.85,
                    filter: 'drop-shadow(0 0 3px rgba(255,140,80,0.8))',
                    pointerEvents: 'none',
                  }}>🔥</span>
                )}
                {/* Cluster footer: HH:MM + read receipt show on the LAST
                    bubble of a cluster only. Inner bubbles render the same
                    div but with the .nee2p-inner-time CSS class — invisible
                    by default, revealed on desktop :hover (touch users see
                    them when they long-press menu pops, where the cluster
                    footer of the LAST bubble already gives them the time). */}
                <div className={isLastInCluster || m.delivery ? '' : 'nee2p-inner-time'} style={{
                  fontSize: 10,
                  color: mine
                    ? (p.text === '#ffffff' ? 'rgba(255,255,255,0.8)' : 'rgba(10,10,16,0.55)')
                    : 'rgba(255,255,255,0.45)',
                  marginTop: 4, textAlign: 'right',
                  fontFamily: 'Geist Mono, ui-monospace, monospace', letterSpacing: 0.2,
                  minHeight: 12, // reserve space so the cluster footer doesn't
                                 // jiggle when hover toggles the inner row.
                }}>
                  {m.time}
                  {mine && m.delivery === 'failed' && (
                    <button className="retry-send" onPointerDown={e => e.stopPropagation()}
                      onClick={() => onRetry(m.id)}>{t('chat.failed')} · {t('common.retry')}</button>
                  )}
                  {mine && m.delivery === 'queued' && <span role="status"> · {t('chat.queued')}</span>}
                  {mine && m.delivery === 'sending' && <span role="status"> · {t('chat.sending')}</span>}
                  {mine && m.delivery === 'stored' && (() => {
                    const label = m.seen ? t('chat.read_status') : m.delivered ? t('chat.delivered') : t('chat.accepted');
                    return <span title={label} aria-label={label} className="message-receipt"
                      data-status={m.seen ? 'read' : m.delivered ? 'delivered' : 'accepted'}>
                      {m.delivered ? '✓✓' : '✓'}
                    </span>;
                  })()}
                </div>
                {/* Reactions footer: glass pills, one per emoji, tap to toggle.
                    `mine` here means the bubble belongs to perspective. The
                    "is this MY reaction" check uses perspective slot, not
                    bubble ownership. */}
                {m.reactions && Object.keys(m.reactions).length > 0 && (
                  <div style={{
                    display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6,
                    justifyContent: mine ? 'flex-end' : 'flex-start',
                    minWidth: 0, overflow: 'hidden',
                  }}>
                    {Object.entries(m.reactions).map(([emoji, reactors]) => {
                      const reactorNums = (Array.isArray(reactors) ? reactors : [])
                        .map(s => slotUtil.coerceSlot(s)).filter(s => s !== null);
                      const myReact = reactorNums.includes(perspective);
                      const count = reactorNums.length;
                      if (count === 0) return null;
                      // 2-party: show just the count. Groups: show the slot
                      // letters/numbers that reacted, e.g. "👍 1 3".
                      // Tooltip: list of reactors as friendly names (or labels
                      // if names aren't ready yet). Hover shows e.g.
                      // "белый ветер · участник 2, тихий шёпот · участник 3".
                      const reactorTitle = reactorNums.map(n => {
                        const lbl = slotUtil.slotLabel(n, groupMax);
                        const fn = friendlyFor(n);
                        return fn ? (fn + ' · ' + lbl) : lbl;
                      }).join(', ');
                      return (
                        <button
                          key={emoji}
                          title={reactorTitle}
                          onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); }}
                          onClick={(e) => {
                            e.preventDefault(); e.stopPropagation();
                            if (onReact) onReact(m.id, emoji);
                          }}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '2px 8px',
                            borderRadius: 999, border: 'none', cursor: 'pointer',
                            background: myReact
                              ? 'rgba(120,170,255,0.22)'
                              : 'rgba(255,255,255,0.10)',
                            boxShadow: myReact
                              ? 'inset 0 0 0 0.5px rgba(150,200,255,0.55), 0 0 6px rgba(120,170,255,0.18)'
                              : 'inset 0 0 0 0.5px rgba(255,255,255,0.10)',
                            color: myReact ? '#cfe3ff' : 'rgba(255,255,255,0.85)',
                            fontSize: 12, fontFamily: 'inherit', lineHeight: 1.2,
                            backdropFilter: 'blur(12px) saturate(160%)',
                            WebkitBackdropFilter: 'blur(12px) saturate(160%)',
                            transition: 'all 0.12s ease',
                          }}
                        >
                          <span style={{ fontSize: 13 }}>{emoji}</span>
                          {isGroup ? (
                            <span style={{
                              fontSize: 10, opacity: 0.85,
                              fontFamily: "'Geist Mono', monospace", letterSpacing: 0.3,
                            }}>
                              {reactorNums.map(n => n + 1).join(' ')}
                            </span>
                          ) : (count > 1 && (
                            <span style={{
                              fontSize: 10, opacity: 0.8,
                              fontFamily: "'Geist Mono', monospace",
                            }}>{count}</span>
                          ))}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            ));
          }
          return nodes;
        })()}

        {partnerTyping && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{
              padding: '12px 16px',
              borderRadius: 22, borderBottomLeftRadius: 6,
              background: 'rgba(255,255,255,0.06)',
              backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 0.5px rgba(255,255,255,0.08)',
              display: 'flex', alignItems: 'center', gap: 4,
            }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{
                  width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.6)',
                  animation: `pulse-dot 1.2s ease-in-out ${i * 0.15}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: '8px 12px 0', paddingBottom: 'max(30px, env(safe-area-inset-bottom, 0px))', position: 'relative', zIndex: 5 }}>
        {/* Burn-after-read — icon toggle; panel expands on tap or when armed */}
        {(burnPanelOpen || burnTtl) && (
          <div style={{
            margin: '0 4px 6px',
            display: 'flex', alignItems: 'center', gap: 6,
            fontSize: 11, fontFamily: "'Geist Mono', monospace",
            color: 'var(--tx-60)', letterSpacing: 0.3,
            flexWrap: 'wrap',
            animation: 'fade-up 0.15s ease',
          }}>
            <span style={{ opacity: 0.8 }}>🔥 {t('chat.burn_aria').toLowerCase()}:</span>
            {[
              { id: null,  label: t('chat.burn_off') },
              { id: 10,    label: '10с' },
              { id: 60,    label: '1м' },
              { id: 3600,  label: '1ч' },
            ].map(opt => {
              const active = burnTtl === opt.id;
              return (
                <button key={String(opt.id)}
                  onClick={() => { setBurnTtl(opt.id); if (!opt.id) setBurnPanelOpen(false); }}
                  style={{
                    padding: '3px 9px', border: 'none', cursor: 'pointer',
                    borderRadius: 999,
                    background: active ? 'rgba(255,140,80,0.20)' : 'rgba(255,255,255,0.05)',
                    boxShadow: active
                      ? 'inset 0 0 0 0.5px rgba(255,170,110,0.55), 0 0 8px rgba(255,140,80,0.18)'
                      : 'inset 0 0 0 0.5px rgba(255,255,255,0.08)',
                    color: active ? '#ffb178' : 'var(--tx-80)',
                    fontFamily: 'inherit', fontSize: 11, letterSpacing: 0.3,
                    transition: 'all 0.15s ease',
                  }}>
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
        {replyingTo && (
          <div style={{
            margin: '0 4px 6px', padding: '8px 12px',
            borderRadius: 14, display: 'flex', alignItems: 'center', gap: 10,
            background: 'rgba(255,255,255,0.06)',
            borderLeft: `3px solid ${p.a}`,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 0 0 0.5px rgba(255,255,255,0.08)',
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, color: 'var(--tx-60)',
                letterSpacing: 0.6, textTransform: 'uppercase', fontFamily: "'Geist Mono', monospace" }}>
                {(() => {
                  const repSide = slotUtil.coerceSlot(replyingTo.side);
                  if (repSide === perspective) return t('chat.reply_to_mine');
                  const lbl = repSide !== null ? slotUtil.slotLabel(repSide, groupMax) : '?';
                  return `${t('chat.reply_plain')} ${lbl}`;
                })()}
              </div>
              <div style={{ fontSize: 12, color: 'var(--tx-80)', marginTop: 2,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {(replyingTo.text || '').slice(0, 120)}
              </div>
            </div>
            <button onClick={cancelReply} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 12,
              color: 'var(--tx-60)', flexShrink: 0,
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6l-12 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        )}
        <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden' }}>
          <div style={{
            position: 'absolute', inset: 0, borderRadius: 24,
            backdropFilter: 'blur(40px) saturate(180%)',
            WebkitBackdropFilter: 'blur(40px) saturate(180%)',
            background: 'var(--lens)',
            boxShadow: 'var(--rim)',
          }} />
          <div style={{ position: 'relative', padding: 6, display: 'flex', alignItems: 'center', gap: 6, overflow: 'visible' }}>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              // `accept` is a hint, not a hard restriction: iOS uses it to
              // surface its optimised camera/photos sheet; desktop browsers
              // still let users pick anything via "All files". Listing the
              // common types here is enough to get the better UX on mobile.
              accept="image/*,video/*,audio/*,application/pdf"
              onChange={onFilePicked}
            />
            <button
              type="button"
              onClick={onPaperclip} disabled={!canAttach}
              title={canAttach ? t('chat.file_attach') : t('chat.attach_wait')}
              aria-label={t('chat.file_attach')}
              style={{
                width: 40, height: 40, borderRadius: 14, border: 'none', cursor: 'pointer',
                background: 'rgba(255,255,255,0.06)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
              <PaperclipIcon size={18} color="#fff" />
            </button>

            {/* Burn-after-read toggle button */}
            <button
              type="button"
              onClick={() => setBurnPanelOpen(v => !v)}
              aria-label={t('chat.burn_aria')}
              title={t('chat.burn_title')}
              style={{
                width: 40, height: 40, borderRadius: 14, border: 'none', cursor: 'pointer',
                background: burnTtl ? 'rgba(255,140,80,0.18)' : 'rgba(255,255,255,0.06)',
                boxShadow: burnTtl
                  ? 'inset 0 0 0 0.5px rgba(255,170,110,0.4)'
                  : 'inset 0 1px 0 rgba(255,255,255,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                fontSize: 17, lineHeight: 1,
                transition: 'background 0.2s',
              }}>
              🔥
            </button>

            {/* When recording, the text input is replaced by a recording HUD */}
            {recording ? (
              <div style={{
                flex: 1, display: 'flex', alignItems: 'center', gap: 10,
                padding: '0 12px', minHeight: 40,
                color: recording.cancel ? '#ff7a7a' : '#fff',
              }}>
                <span style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: '#ff5a5a',
                  boxShadow: '0 0 12px rgba(255,90,90,0.8)',
                  animation: 'pulse-dot 1.2s ease-in-out infinite',
                  flexShrink: 0,
                }} />
                <span style={{
                  fontFamily: "'Geist Mono', ui-monospace, monospace",
                  fontSize: 13, fontWeight: 600, letterSpacing: -0.1, minWidth: 44,
                }}>
                  {formatMmSs(Math.floor(recording.elapsed / 1000))}
                </span>
                <span style={{
                  flex: 1, fontSize: 12, color: 'rgba(255,255,255,0.55)',
                  letterSpacing: 0.2,
                  transform: `translateX(${Math.min(0, recording.dragDx || 0)}px)`,
                  transition: 'opacity 0.1s ease',
                  opacity: recording.cancel ? 0.5 : 1,
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>
                  {recording.cancel ? t('chat.rec_release_to_cancel') : t('chat.rec_slide_to_cancel')}
                </span>
              </div>
            ) : (
              <textarea className="composer-input"
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  const v = e.target.value;
                  setInput(v);
                  if (v) {
                    sendTyping(true);
                    clearTimeout(typingTimerRef.current);
                    typingTimerRef.current = setTimeout(() => sendTyping(false), 2000);
                  } else {
                    clearTimeout(typingTimerRef.current);
                    sendTyping(false);
                  }
                }}
                onKeyDown={(e) => {
                  // Enter sends; Shift+Enter inserts a real newline. The old
                  // single-line <input> silently converted pasted newlines to
                  // spaces at paste time (browser behavior for single-line
                  // inputs), so multi-line pastes arrived flattened. A textarea
                  // keeps them. isComposing guards IME (CJK) Enter-to-confirm.
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                onFocus={(e) => {
                  // Fallback for browsers without visualViewport (or where the
                  // viewport listener is no-op): nudge the input into view
                  // after the soft-keyboard finishes its open animation.
                  // The visualViewport-resize listener registered in a useEffect
                  // below handles iOS Safari, where the keyboard transition is
                  // slower than 300ms and shrinks visualViewport.height.
                  if (typeof window === 'undefined' || !window.visualViewport) {
                    setTimeout(() => {
                      try { e.target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
                    }, 300);
                  }
                }}
                inputMode="text"
                enterKeyHint="send"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="sentences"
                placeholder={t('chat.placeholder')}
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  color: '#fff', fontSize: 15, fontFamily: 'inherit',
                  padding: '10px 14px', letterSpacing: -0.1,
                  resize: 'none', overflowY: 'auto',
                  lineHeight: 1.35, maxHeight: 120,
                }}
              />
            )}
            {/* Action button: send when there is text; mic (hold-to-record) otherwise. */}
            {input.trim() && !recording ? (
              <button aria-label={t('chat.send')} onClick={send} style={{
                width: 40, height: 40, borderRadius: 16, border: 'none', cursor: 'pointer',
                background: p.accent,
                boxShadow: `0 4px 14px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                transition: 'all 0.2s ease',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, position: 'relative',
              }}>
                <Icon.Send size={16} color={p.text} />
                {burnTtl && (
                  <span style={{
                    position: 'absolute', top: -4, right: -4,
                    fontSize: 12, lineHeight: 1,
                    filter: 'drop-shadow(0 0 4px rgba(255,140,80,0.8))',
                  }}>🔥</span>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={micDenied || !canAttach}
                onPointerDown={onMicPointerDown}
                onPointerMove={onMicPointerMove}
                onPointerUp={onMicPointerUp}
                onPointerCancel={onMicPointerCancel}
                onContextMenu={(e) => e.preventDefault()}
                aria-label={recording ? t('chat.recording') : t('chat.hold_record')}
                style={{
                  width: 40, height: 40, borderRadius: 16, border: 'none',
                  cursor: micDenied ? 'not-allowed' : 'pointer',
                  background: recording
                    ? (recording.cancel
                        ? 'linear-gradient(180deg, #ff5a5a, #b03030)'
                        : p.accent)
                    : 'rgba(255,255,255,0.08)',
                  boxShadow: recording
                    ? `0 4px 14px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.12)',
                  transition: 'all 0.18s ease',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  opacity: micDenied ? 0.4 : 1, flexShrink: 0,
                  transform: recording ? 'scale(1.08)' : 'scale(1)',
                  touchAction: 'none',
                }}>
                <MicIcon size={18} color={recording ? p.text : '#fff'} />
              </button>
            )}
          </div>
          {uploadProgress > 0 && (
            <div style={{
              position: 'absolute', top: 4, right: 8, display: 'flex', gap: 4,
              alignItems: 'center', fontSize: 10, color: 'var(--tx-60)',
              fontFamily: "'Geist Mono', monospace", letterSpacing: 0.2,
              pointerEvents: 'none',
            }}>
              <span style={{
                width: 8, height: 8, borderRadius: '50%', background: p.a,
                boxShadow: `0 0 8px ${p.glow}`,
                animation: 'pulse-dot 1.2s ease-in-out infinite',
              }} />
              <span>{t('blob.uploading')} {uploadProgress > 1 ? `· ${uploadProgress}` : ''}</span>
            </div>
          )}
        </div>
        {micToast && (
          <div style={{
            position: 'fixed', left: 0, right: 0, bottom: 100, display: 'flex',
            justifyContent: 'center', pointerEvents: 'none', zIndex: 60,
          }}>
            <div style={{
              padding: '8px 14px', borderRadius: 14,
              background: 'rgba(20,20,28,0.92)', color: '#fff', fontSize: 12,
              boxShadow: '0 8px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
            }}>
              {micToast}
            </div>
          </div>
        )}
      </div>

      {menuMsg && (
        <MessageActionMenu
          palette={palette}
          msg={menuMsg}
          isMine={menuMsg.side === perspective}
          onQuote={() => quoteMessage(menuMsg)}
          onDelete={() => deleteMessage(menuMsg)}
          onReact={(emoji) => { if (onReact) onReact(menuMsg.id, emoji); closeMenu(); }}
          onClose={closeMenu}
        />
      )}

      {safetyOpen && (
        <SafetyNumbersModal
          palette={palette}
          fingerprint={safetyFingerprint}
          checkedKeys={checkedKeys} verifyKey={verifyKey} changedKeys={changedKeys}
          onClose={() => setSafetyOpen(false)}
          expiresAt={expiresAt}
          totalSeconds={totalSeconds}
          sessionHash={sessionHash}
          groupMax={groupMax}
          participants={participants}
        />
      )}

      {/* Invite overlay — accessible at any time from header */}
      {inviteOpen && (
        <div onClick={() => setInviteOpen(false)} style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.55)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          padding: '0 12px 0', paddingBottom: 'max(28px, env(safe-area-inset-bottom, 0px))',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 420,
            background: 'var(--sheet)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
            borderRadius: 24, padding: '8px 0 4px', overflowY: 'auto', maxHeight: 'min(80vh, 80dvh)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '8px 16px 4px' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.7)' }}>
                {t('chat.invite_panel')}
              </span>
              <button onClick={() => setInviteOpen(false)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'rgba(255,255,255,0.3)', fontSize: 18, padding: '2px 6px',
              }}>✕</button>
            </div>
            <ShareCodeCard palette={palette} hash={sessionHash} phrase={sharePhrase}
              partnerClaimed={partnerClaimed} />
          </div>
        </div>
      )}

      {/* ─── WebRTC call UI: transient toast (owner: webrtc-calls) ───
          Floats at the top of the chat for peer-side outcomes (rejected,
          ended, missed, busy). Text comes pre-translated from nee2p-app.jsx
          callToastForCode(); no i18n action needed here. */}
      {callToast && (
        <div style={{
          position: 'absolute', top: 'max(72px, env(safe-area-inset-top, 0px))',
          left: '50%', transform: 'translateX(-50%)',
          zIndex: 230,
          padding: '8px 14px', borderRadius: 12,
          background: 'rgba(20,20,30,0.92)',
          boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.4)',
          color: '#fff', fontSize: 13, letterSpacing: 0.2,
          animation: 'fade-up 0.2s ease',
          pointerEvents: 'none',
        }}>{callToast}</div>
      )}

      {/* ─── WebRTC call UI: incoming bottom sheet (owner: webrtc-calls) ─── */}
      {callState === 'incoming' && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 220,
          background: 'rgba(0,0,0,0.55)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          padding: '0 12px 0', paddingBottom: 'max(28px, env(safe-area-inset-bottom, 0px))',
          animation: 'fade-up 0.18s ease',
        }}>
          <div style={{
            width: '100%', maxWidth: 420, background: 'var(--sheet)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
            borderRadius: 24, padding: '20px 18px 18px',
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 72, height: 72, borderRadius: '50%',
                background: `linear-gradient(135deg, ${p.b}, ${p.a})`,
                boxShadow: `0 6px 24px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--ff-mono)', fontWeight: 700, fontSize: 26, color: '#fff',
              }}>
                {callPeer != null
                  ? (slotUtil.slotLabel(callPeer, groupMax) || '·')
                  : (partnerLetter || '·')}
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', letterSpacing: 0.3 }}>
                  {t('chat.call_incoming')}
                </div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#fff', marginTop: 4 }}>
                  {callPeer != null && friendlyFor(callPeer) ? friendlyFor(callPeer) : (partnerFriendly || t('call.peer_anonymous'))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, width: '100%', marginTop: 6 }}>
                <button onClick={() => { if (onRejectCall) onRejectCall(); }}
                  style={{
                    flex: 1, minHeight: 50, borderRadius: 14, border: 'none', cursor: 'pointer',
                    background: 'rgba(255,90,90,0.18)',
                    boxShadow: 'inset 0 0 0 0.5px rgba(255,140,140,0.4)',
                    color: '#ff9a9a', fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
                  }}>{t('chat.call_reject')}</button>
                <button onClick={() => { if (onAnswerCall && confirm(t('chat.call_privacy'))) onAnswerCall(); }}
                  style={{
                    flex: 1, minHeight: 50, borderRadius: 14, border: 'none', cursor: 'pointer',
                    background: 'rgba(80,180,140,0.25)',
                    boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.6), 0 0 18px rgba(123,224,177,0.18)',
                    color: '#a8efc8', fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
                  }}>{t('chat.call_answer')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── WebRTC call UI: active/outgoing/failed overlay mount (owner: webrtc-calls) ─── */}
      {(callState === 'outgoing' || callState === 'active' || callState === 'failed') && (
        <ActiveCallOverlay
          palette={palette}
          callState={callState}
          callMuted={callMuted}
          callOnSpeaker={callOnSpeaker}
          callError={callError}
          peerLabel={callPeer != null ? slotUtil.slotLabel(callPeer, groupMax) : (partnerLetter || '·')}
          peerFriendly={callPeer != null ? friendlyFor(callPeer) : partnerFriendly}
          onHangup={onHangup}
          onToggleMute={onToggleMute}
          onToggleSpeaker={onToggleSpeaker}
          onCheckNetwork={() => { if (confirm(t('chat.call_privacy'))) { setDiagMode('post-failure'); setDiagOpen(true); } }}
        />
      )}

      {/* ─── WebRTC call UI: network diagnostics modal mount (owner: webrtc-calls) ───
          Pre-flight (before call) or post-failure (after a failed call).
          Pre-flight confirm triggers onCall(), which actually initiates the
          WebRTC handshake. */}
      {diagOpen && (
        <NetworkDiagnosticsModal
          mode={diagMode}
          onClose={() => setDiagOpen(false)}
          onConfirm={diagMode === 'pre-flight' ? (() => { if (onCall) onCall(); }) : null}
        />
      )}

      {fullscreenUrl && (
        <div onPointerDown={() => setFullscreenUrl(null)} style={{
          position: 'absolute', inset: 0, zIndex: 80,
          background: 'rgba(2,2,6,0.96)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 12, animation: 'fade-up 0.18s ease',
        }}>
          <img src={fullscreenUrl} alt="" style={{
            maxWidth: '100%', maxHeight: '100%', objectFit: 'contain',
            borderRadius: 12, boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
          }} />
        </div>
      )}

      {/* Drag-and-drop confirmation modal. Lists the dropped files and asks
          the user before sending anything — an accidental drop never leaks. */}
      {pendingDrop && (
        <div onPointerDown={(e) => { if (e.target === e.currentTarget) cancelPendingDrop(); }} style={{
          position: 'absolute', inset: 0, zIndex: 90,
          background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 16, animation: 'fade-up 0.18s ease',
        }}>
          <div style={{
            width: '100%', maxWidth: 380, background: 'var(--sheet)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
            borderRadius: 20, padding: '18px 16px 14px',
          }}>
            <div style={{ color: '#fff', fontSize: 15, fontWeight: 600, letterSpacing: 0.2,
              marginBottom: 4, textAlign: 'center' }}>
              {pendingDrop.length === 1 ? t('drop.confirm_one') : t('drop.confirm_many')}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, textAlign: 'center',
              marginBottom: 14 }}>
              {pendingDrop.length === 1
                ? (pendingDrop[0].name || t('drop.untitled'))
                : (pendingDrop.length + ' ' + t('drop.files_word'))}
            </div>

            <div style={{ maxHeight: 180, overflowY: 'auto', marginBottom: 14,
              display: 'flex', flexDirection: 'column', gap: 6 }}>
              {pendingDrop.map((f, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 10px', borderRadius: 12,
                  background: 'rgba(255,255,255,0.05)',
                }}>
                  <Icon.Plus size={14} color="rgba(255,255,255,0.5)" />
                  <span style={{ flex: 1, color: '#fff', fontSize: 13,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.name || t('drop.untitled')}
                  </span>
                  <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11,
                    fontFamily: "'Geist Mono', monospace" }}>
                    {formatBytes(f.size)}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={cancelPendingDrop} style={{
                flex: 1, minHeight: 48, borderRadius: 14, border: 'none', cursor: 'pointer',
                background: 'rgba(255,255,255,0.06)',
                boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.12)',
                color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
              }}>{t('drop.cancel')}</button>
              <button onClick={confirmPendingDrop} style={{
                flex: 1, minHeight: 48, borderRadius: 14, border: 'none', cursor: 'pointer',
                background: 'rgba(80,180,140,0.25)',
                boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.6), 0 0 18px rgba(123,224,177,0.18)',
                color: '#bff3d6', fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
              }}>{t('drop.send')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── WebRTC call UI: error copy (owner: webrtc-calls, i18n-wrapped by i18n) ───
// Map a structured NeeCall error code → user-facing message for the active-call
// overlay. `tr` is the i18n translator (window.Nee2Pi18n.t) passed in from the
// caller so the helper can stay outside any component. Returns null when the
// code shouldn't override the generic "no connection" header (e.g. peer-*
// codes are already shown as toasts).
function callErrorCopy(code, tr) {
  switch (code) {
    case 'mic-denied':         return tr('call.err.mic_denied');
    case 'mic-error':          return tr('call.err.mic_error');
    case 'unsupported':        return tr('call.err.unsupported');
    case 'insecure-context':   return tr('call.err.insecure_context');
    case 'ice-failed':         return tr('call.err.ice_failed');
    case 'connection-failed':  return tr('call.err.connection_failed');
    case 'timeout':            return tr('call.err.timeout');
    case 'peer-busy':          return tr('call.err.peer_busy');
    case 'peer-unsupported':   return tr('call.err.peer_unsupported');
    case 'peer-rejected':      return tr('call.err.peer_rejected');
    case 'peer-ended':
    case 'peer-missed':
      return null; // toast covers this; overlay shows generic no-connection header
    default:
      return null;
  }
}

// ─── WebRTC call UI: active overlay (owner: webrtc-calls) ───
// Shown while a call is ringing (outgoing), active, or failed.
// Sits on top of the chat. Closing routes through onHangup so the peer is
// notified.
function ActiveCallOverlay({ palette, callState, callMuted, callOnSpeaker, callError,
                             peerLabel, peerFriendly,
                             onHangup, onToggleMute, onToggleSpeaker, onCheckNetwork }) {
  const p = usePalette(palette);
  // i18n: aliased to `tr` to avoid colliding with local timer handles (`t`)
  // used by the elapsed-seconds and auto-dismiss effects below.
  const [lang] = window.Nee2Pi18n.useLang();
  const tr = window.Nee2Pi18n.t;
  const [startedAt, setStartedAt] = React.useState(null);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    if (callState === 'active' && !startedAt) setStartedAt(Date.now());
  }, [callState]);
  React.useEffect(() => {
    if (callState !== 'active') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [callState]);
  // Auto-dismiss the overlay after 10s when in 'failed' state — gives users
  // enough time to read the error + tap "Проверить сеть" before we tear down.
  // (5s was too rushed.)
  React.useEffect(() => {
    if (callState !== 'failed') return;
    const t = setTimeout(() => { if (onHangup) onHangup(); }, 10000);
    return () => clearTimeout(t);
  }, [callState, onHangup]);
  const elapsedSec = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  const status = callState === 'outgoing' ? tr('call.status.connecting')
    : callState === 'failed' ? tr('call.status.no_connection')
    : callState === 'active' ? `${mm}:${ss}` : '';
  const detail = callState === 'failed' ? callErrorCopy(callError, tr) : null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 210,
      background: 'linear-gradient(180deg, rgba(8,10,18,0.92), rgba(2,2,8,0.96))',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', flexDirection: 'column',
      paddingTop: 'max(48px, env(safe-area-inset-top, 0px))',
      paddingBottom: 'max(28px, env(safe-area-inset-bottom, 0px))',
      animation: 'fade-up 0.2s ease',
    }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 18, padding: '0 24px' }}>
        <div style={{
          width: 124, height: 124, borderRadius: '50%',
          background: `linear-gradient(135deg, ${p.b}, ${p.a})`,
          boxShadow: `0 10px 40px ${p.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--ff-mono)', fontWeight: 700, fontSize: 44, color: '#fff',
          animation: callState === 'outgoing' ? 'pulse-dot 1.6s ease-in-out infinite' : 'none',
        }}>{peerLabel || '·'}</div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 600, color: '#fff' }}>
            {peerFriendly || tr('call.peer_anonymous')}
          </div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', marginTop: 8,
            fontFamily: callState === 'active' ? 'var(--ff-mono)' : 'inherit',
            letterSpacing: callState === 'active' ? 0.5 : 0.3 }}>
            {status}
          </div>
          {detail && (
            <div style={{
              fontSize: 12, color: '#ffb088', marginTop: 8,
              maxWidth: 280, lineHeight: 1.4, padding: '0 16px',
            }}>
              {detail}
            </div>
          )}
          {callState === 'failed' && onCheckNetwork && (
            <button onClick={onCheckNetwork} style={{
              marginTop: 14, padding: '8px 16px', borderRadius: 10,
              background: 'rgba(122,154,223,0.22)',
              boxShadow: 'inset 0 0 0 0.5px rgba(150,180,235,0.5)',
              border: 'none', color: '#d5e2ff', fontSize: 13, fontWeight: 500,
              fontFamily: 'inherit', cursor: 'pointer',
            }}>{tr('call.action.check_network')}</button>
          )}
          {callState === 'failed' && (
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', marginTop: 10 }}>
              {tr('call.auto_dismiss_hint')}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 22, padding: '0 24px 8px' }}>
        <button onClick={() => { if (onToggleMute) onToggleMute(); }}
          aria-label={callMuted ? tr('call.action.mute_on') : tr('call.action.mute_off')}
          title={callMuted ? tr('call.action.mute_on') : tr('call.action.mute_off')}
          style={{
            width: 60, height: 60, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: callMuted ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)',
            boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.18)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="9" y="3" width="6" height="12" rx="3" stroke="#fff" strokeWidth="1.8"/>
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/>
            {callMuted && <path d="M4 4l16 16" stroke="#ff7a7a" strokeWidth="2" strokeLinecap="round"/>}
          </svg>
        </button>

        <button onClick={() => { if (onHangup) onHangup(); }}
          aria-label={tr('call.action.hangup')}
          title={tr('call.action.hangup')}
          style={{
            width: 72, height: 72, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, #e84a4a, #b22222)',
            boxShadow: '0 8px 24px rgba(232,74,74,0.45), inset 0 1px 0 rgba(255,255,255,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" style={{ transform: 'rotate(135deg)' }}>
            <path d="M5 4c0-.6.4-1 1-1h3.3c.5 0 .9.3 1 .8l1 4.2c.1.5-.1 1-.5 1.2l-2 1.2c1.2 2.5 3.2 4.5 5.7 5.7l1.2-2c.3-.4.8-.6 1.3-.5l4.2 1c.5.1.8.5.8 1V19c0 .6-.4 1-1 1h-2C9.5 20 4 14.5 4 7V5z"
              stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" fill="none"/>
          </svg>
        </button>

        <button onClick={() => { if (onToggleSpeaker) onToggleSpeaker(); }}
          aria-label={callOnSpeaker ? tr('call.action.speaker_off') : tr('call.action.speaker_on')}
          title={callOnSpeaker ? tr('call.action.speaker_off') : tr('call.action.speaker_on')}
          style={{
            width: 60, height: 60, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: callOnSpeaker ? 'rgba(80,180,140,0.25)' : 'rgba(255,255,255,0.08)',
            boxShadow: callOnSpeaker
              ? 'inset 0 0 0 0.5px rgba(123,224,177,0.5)'
              : 'inset 0 0 0 0.5px rgba(255,255,255,0.18)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M4 9v6h4l5 4V5L8 9H4z" stroke={callOnSpeaker ? '#7be0b1' : '#fff'} strokeWidth="1.8" strokeLinejoin="round"/>
            <path d="M16 8a5 5 0 0 1 0 8M19 5a8 8 0 0 1 0 14"
              stroke={callOnSpeaker ? '#7be0b1' : '#fff'} strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  );
}

// ─── Connection-mode pill + switcher sheet (owner: main-ux) ───
// `ModePill` lives in the WelcomeScreen top bar and shows the active mode
// (RELAY / DIRECT / LOCAL) with a live availability dot from window.Nee2PProbe.
// Clicking it opens `ModeSwitcherSheet`, a bottom-anchored modal that mirrors
// NetworkDiagnosticsModal's chrome and lets the user pick a different mode.

// Mode metadata — single source of truth for both pill and sheet.
const MODES = [
  { key: 'relay',  icon: '◉', nameKey: 'mode.relay.name',  descKey: 'mode.relay.desc'  },
  { key: 'direct', icon: '⇄', nameKey: 'mode.direct.name', descKey: 'mode.direct.desc' },
  { key: 'local',  icon: '⌖', nameKey: 'mode.local.name',  descKey: 'mode.local.desc'  },
];

// Map probe-result status → (dot color, status-pill colors, i18n key).
// `status` from the probe is one of 'available' | 'limited' | 'unavailable'.
function _modeStatusStyle(status) {
  if (status === 'available') {
    return {
      dot: '#7be0b1',
      pillBg: 'rgba(80,180,140,0.25)',
      pillFg: '#7be0b1',
      labelKey: 'mode.status.available',
    };
  }
  if (status === 'limited') {
    return {
      dot: '#ffd166',
      pillBg: 'rgba(255,209,102,0.18)',
      pillFg: '#ffd166',
      labelKey: 'mode.status.limited',
    };
  }
  // unavailable / unknown
  return {
    dot: '#ff7a4d',
    pillBg: 'rgba(232,90,90,0.22)',
    pillFg: '#ff9a9a',
    labelKey: 'mode.status.unavailable',
  };
}

// Helper: kick off a probe and return the result for one mode. Resilient to
// missing window.Nee2PProbe (returns a synthetic "unavailable" placeholder so
// callers never crash).
async function _probeOne(modeKey) {
  try {
    const probe = window.Nee2PProbe;
    if (!probe) return null;
    if (modeKey === 'relay') {
      const {status} = await probe.probeRelayReachable();
      return {status: status === 'green' ? 'available' : status === 'red' ? 'unavailable' : 'limited'};
    }
    if (modeKey === 'direct') return {status: window.RTCPeerConnection ? 'limited' : 'unavailable'};
    return {status: window.Nee2PBridge?.mpcStart ? 'limited' : 'unavailable'};
  } catch {
    return null;
  }
}

function ModePill({ currentMode, onClick }) {
  const tr = window.Nee2Pi18n.t;
  const [status, setStatus] = React.useState('unknown');

  // Probe the current mode now; refresh every 30s while mounted.
  React.useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const r = await _probeOne(currentMode);
      if (cancelled) return;
      setStatus((r && r.status) || 'unknown');
    };
    refresh();
    const id = setInterval(refresh, 30000);
    return () => { cancelled = true; clearInterval(id); };
  }, [currentMode]);

  const style = _modeStatusStyle(status);
  const labelKey = 'mode.pill.' + currentMode;
  const label = tr(labelKey) || currentMode.toUpperCase();

  return (
    <button
      onClick={onClick}
      aria-label={label}
      style={{
        height: 28, padding: '0 9px', border: 'none', cursor: 'pointer',
        borderRadius: 9999,
        background: 'rgba(255,255,255,0.025)',
        boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1)',
        display: 'inline-flex', alignItems: 'center', gap: 6,
        fontSize: 9.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase',
        color: 'var(--tx-40)',
        fontFamily: 'var(--ff-mono)',
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        transition: 'background 0.18s ease',
      }}
    >
      <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: style.dot,
        boxShadow: '0 0 6px ' + style.dot + '55',
      }} />
      <span>{label}</span>
      <span style={{ fontSize: 8, opacity: 0.55, marginLeft: 1 }}>▾</span>
    </button>
  );
}

// Single row inside a mode-card's checklist. Mirrors NetworkDiagnosticsModal.Row
// but tightened — smaller dot, optional right-aligned mono metric.
function _ModeCheckRow({ row }) {
  const s = row && row.status;
  // net-probe.js uses 'green'/'yellow'/'red'; accept legacy 'ok'/'warn' too.
  const ok = s === 'green' || s === 'ok';
  const warn = s === 'yellow' || s === 'warn';
  // anything else (red / err / undefined) = red
  const dotBg = ok
    ? 'rgba(80,180,140,0.25)'
    : warn ? 'rgba(255,209,102,0.20)' : 'rgba(232,90,90,0.22)';
  const dotStroke = ok
    ? 'rgba(123,224,177,0.6)'
    : warn ? 'rgba(255,209,102,0.6)' : 'rgba(255,140,140,0.5)';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      paddingLeft: 8, paddingTop: 6, paddingBottom: 6,
      borderBottom: '0.5px solid rgba(255,255,255,0.04)',
      fontSize: 12.5,
    }}>
      <div style={{
        flexShrink: 0,
        width: 14, height: 14, borderRadius: '50%',
        background: dotBg,
        boxShadow: 'inset 0 0 0 0.5px ' + dotStroke,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {ok ? (
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
            <path d="M5 12l5 5 9-11" stroke="#7be0b1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        ) : warn ? (
          <span style={{ fontSize: 9, fontWeight: 700, color: '#ffd166', lineHeight: 1 }}>!</span>
        ) : (
          <svg width="7" height="7" viewBox="0 0 24 24" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="#ff9a9a" strokeWidth="3" strokeLinecap="round"/>
          </svg>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0, color: 'rgba(255,255,255,0.85)' }}>
        {row && row.label}
      </div>
      {row && (row.value || row.detail) && (
        <div style={{
          flexShrink: 0, fontFamily: 'var(--ff-mono)',
          fontSize: 11, color: 'rgba(255,255,255,0.5)',
          letterSpacing: 0.2,
        }}>
          {row.value || row.detail}
        </div>
      )}
    </div>
  );
}

function _ModeCard({ mode, result, isActive, onSelect }) {
  const tr = window.Nee2Pi18n.t;
  const [expanded, setExpanded] = React.useState(false);

  // Treat a missing probe (deploy-gap) as all-yellow with one "probe unavailable" row.
  const safeResult = result || {
    status: 'limited',
    rows: [{ label: tr('mode.status.limited') || 'Probe unavailable', status: 'yellow' }],
  };
  const rows = Array.isArray(safeResult.rows) ? safeResult.rows : [];
  // net-probe.js uses 'green'/'yellow'/'red'; accept legacy 'ok'/'warn' too.
  const greenCount = rows.filter(r => r && (r.status === 'green' || r.status === 'ok')).length;
  const total = rows.length;

  const style = _modeStatusStyle(safeResult.status);
  const unavailable = safeResult.status === 'unavailable';

  const cardBorder = isActive
    ? '0.5px solid rgba(123,224,177,0.35)'
    : '0.5px solid rgba(255,255,255,0.06)';
  const cardShadow = isActive
    ? '0 0 18px rgba(123,224,177,0.18)'
    : 'none';

  return (
    <div style={{
      padding: 16, borderRadius: 16,
      background: 'rgba(255,255,255,0.02)',
      border: cardBorder,
      boxShadow: cardShadow,
      display: 'flex', flexDirection: 'column', gap: 12,
      marginBottom: 10,
    }}>
      {/* Header row: icon + name + status pill */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{
          fontSize: 16, color: style.pillFg, lineHeight: 1,
          width: 22, textAlign: 'center',
        }}>{mode.icon}</span>
        <div style={{
          flex: 1, fontSize: 14, fontWeight: 600, color: '#fff',
          letterSpacing: 0.2, textTransform: 'uppercase',
          fontFamily: 'var(--ff-mono)',
        }}>{tr(mode.nameKey) || mode.key.toUpperCase()}</div>
        <div style={{
          padding: '4px 8px', borderRadius: 9999,
          background: style.pillBg, color: style.pillFg,
          fontSize: 9.5, fontWeight: 700, letterSpacing: 1.2,
          textTransform: 'uppercase', fontFamily: 'var(--ff-mono)',
        }}>{tr(style.labelKey) || safeResult.status}</div>
      </div>

      {/* Description */}
      <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.65)', lineHeight: 1.45 }}>
        {tr(mode.descKey)}
      </div>

      <div style={{ height: 0.5, background: 'rgba(255,255,255,0.06)' }} />

      {/* Expandable checklist */}
      {total > 0 && <button
        onClick={() => setExpanded(e => !e)}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          padding: 0, color: 'rgba(255,255,255,0.7)',
          display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 12, fontWeight: 600, letterSpacing: 0.3,
          fontFamily: 'inherit', textAlign: 'left',
        }}
      >
        <span style={{ fontSize: 9, transition: 'transform 0.15s', display: 'inline-block',
          transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>▾</span>
        <span>{tr('mode.checks.label')}</span>
        <span style={{
          fontFamily: 'var(--ff-mono)', fontSize: 11,
          color: 'rgba(255,255,255,0.45)',
        }}>({greenCount}/{total})</span>
      </button>}

      {total > 0 && expanded && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {rows.map((row, i) => <_ModeCheckRow key={i} row={row} />)}
        </div>
      )}

      <div style={{ height: 0.5, background: 'rgba(255,255,255,0.06)' }} />

      {/* Select button (or active chip) */}
      {isActive ? (
        <div style={{
          height: 44, borderRadius: 12,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          background: 'rgba(80,180,140,0.10)',
          boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.5)',
          color: '#a8efc8', fontSize: 13, fontWeight: 600, letterSpacing: 0.3,
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M5 12l5 5 9-11" stroke="#a8efc8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>{tr('mode.active')}</span>
        </div>
      ) : (
        <GlassButton
          primary
          onClick={() => { if (!unavailable && onSelect) onSelect(mode.key); }}
          disabled={unavailable}
          style={{
            height: 44, borderRadius: 12,
            opacity: unavailable ? 0.4 : 1,
            cursor: unavailable ? 'not-allowed' : 'pointer',
          }}
        >
          {tr('mode.select')}
        </GlassButton>
      )}
    </div>
  );
}

function ModeSwitcherSheet({ open, currentMode, onSelect, onClose }) {
  const tr = window.Nee2Pi18n.t;
  const [results, setResults] = React.useState(null);
  const [probing, setProbing] = React.useState(false);
  const [lastRunAt, setLastRunAt] = React.useState(null);
  const [probeError, setProbeError] = React.useState(null);

  // Manual probe trigger. Always callable from the Refresh button — bypasses
  // the 30s cache by calling refresh() if available, falling back to probeAll().
  const runProbes = React.useCallback(async () => {
    if (!window.Nee2PProbe) {
      setProbeError('window.Nee2PProbe is undefined (net-probe.js failed to load)');
      setResults({});
      return;
    }
    setProbing(true);
    setProbeError(null);
    try {
      const fn = typeof window.Nee2PProbe.refresh === 'function'
        ? window.Nee2PProbe.refresh
        : window.Nee2PProbe.probeAll;
      const r = await fn();
      setResults(r || {});
      setLastRunAt(Date.now());
    } catch (e) {
      setProbeError(String(e && e.message ? e.message : e));
      setResults({});
    } finally {
      setProbing(false);
    }
  }, []);

  // Opening this sheet must not contact trackers, STUN, or request LAN permissions.
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all(MODES.map(async ({key}) => [key, await _probeOne(key)])).then(pairs => {
      if (active) setResults(Object.fromEntries(pairs));
    });
    return () => { active = false; };
  }, [open]);

  if (!open) return null;

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 230,
      background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      padding: '0 12px',
      paddingBottom: 'max(28px, env(safe-area-inset-bottom, 0px))',
      animation: 'fade-up 0.2s ease',
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: '100%', maxWidth: 460, background: 'var(--sheet)',
        boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
        padding: '20px 18px',
        maxHeight: 'min(85vh, 85dvh)', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#fff' }}>{tr('mode.title')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={() => { if (confirm(tr('mode.probe_confirm'))) runProbes(); }}
              disabled={probing}
              title="Run network checks"
              style={{
                background: probing ? 'rgba(255,255,255,0.04)' : 'rgba(123,224,177,0.12)',
                border: '0.5px solid ' + (probing ? 'rgba(255,255,255,0.08)' : 'rgba(123,224,177,0.3)'),
                cursor: probing ? 'wait' : 'pointer',
                color: probing ? 'rgba(255,255,255,0.4)' : '#7be0b1',
                fontSize: 11, padding: '5px 10px', borderRadius: 9999,
                fontFamily: 'var(--ff-mono, ui-monospace, monospace)',
                textTransform: 'uppercase', letterSpacing: 0.3,
              }}>{probing ? '…' : tr('mode.run_checks')}</button>
            <button onClick={onClose} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'rgba(255,255,255,0.4)', fontSize: 20, padding: '0 4px',
            }}>✕</button>
          </div>
        </div>

        {probeError && <p role="alert">{tr('common.error')}</p>}
        {lastRunAt && <p className="note-expiry">{tr('mode.checks.label')} · {new Date(lastRunAt).toLocaleTimeString()}</p>}
        {MODES.map(mode => (
          <_ModeCard
            key={mode.key}
            mode={mode}
            result={results ? results[mode.key] : null}
            isActive={currentMode === mode.key}
            onSelect={key => {
              if (key !== 'direct' || confirm(tr('mode.direct_confirm'))) onSelect(key);
            }}
          />
        ))}

        <div style={{
          marginTop: 6, padding: '10px 14px', borderRadius: 10,
          background: 'rgba(255,255,255,0.03)',
          fontSize: 11, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5,
          textAlign: 'center',
        }}>
          {tr('mode.footer.phrase_works_everywhere')}
        </div>
      </div>
    </div>
  );
}

// ─── WebRTC call UI: network diagnostics modal (owner: webrtc-calls) ───
// Runs NeeCall.diagnose() and displays a human-readable checklist so the
// user can decide WHY a call failed (or whether it's safe to try a fresh call).
//
// Two modes:
//   • mode='pre-flight'  — opens BEFORE a call; if everything looks ok the
//                          user taps the confirm button to actually initiate
//                          the call. Blocked → no confirm button.
//   • mode='post-failure'— opens AFTER a failed call; informational only,
//                          single Close button.
function NetworkDiagnosticsModal({ onClose, mode = 'post-failure', onConfirm }) {
  // i18n: `tr` (not `t`) because the local `natLabel(t)` below takes `t` as
  // the natType parameter — keep them distinct to avoid shadowing.
  const [lang] = window.Nee2Pi18n.useLang();
  const tr = window.Nee2Pi18n.t;
  // Try to seed from cache so the modal opens with results instantly when
  // possible. If cache is empty we render the spinner while diagnose() runs.
  const cached = React.useMemo(() => {
    try { return (window.NeeCall && window.NeeCall.getCachedDiagnose && window.NeeCall.getCachedDiagnose()) || null; }
    catch { return null; }
  }, []);
  const [report, setReport] = React.useState(cached);
  const [running, setRunning] = React.useState(!cached);

  React.useEffect(() => {
    if (cached) return; // skip re-run; already have a fresh result
    let cancelled = false;
    (async () => {
      try {
        const r = await (window.NeeCall && window.NeeCall.diagnose
          ? window.NeeCall.diagnose()
          : Promise.resolve(null));
        if (cancelled) return;
        setReport(r);
      } catch (e) {
        if (!cancelled) setReport({ error: String(e && e.message || e) });
      } finally {
        if (!cancelled) setRunning(false);
      }
    })();
    return () => { cancelled = true; };
  }, [cached]);

  const readiness = report && !report.error ? report.readiness : null;
  const canConfirm = mode === 'pre-flight'
    && !running && report && !report.error
    && (readiness === 'ready' || readiness === 'degraded');

  const Row = ({ ok, neutral, label, hint }) => (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '10px 0', borderBottom: '0.5px solid rgba(255,255,255,0.06)',
    }}>
      <div style={{
        flexShrink: 0, marginTop: 2,
        width: 18, height: 18, borderRadius: '50%',
        background: ok === null || neutral
          ? 'rgba(255,255,255,0.08)'
          : ok ? 'rgba(80,180,140,0.25)' : 'rgba(232,90,90,0.22)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: 'inset 0 0 0 0.5px ' + (ok === null || neutral
          ? 'rgba(255,255,255,0.18)'
          : ok ? 'rgba(123,224,177,0.6)' : 'rgba(255,140,140,0.5)'),
      }}>
        {ok === null || neutral ? (
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.5)' }} />
        ) : ok ? (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
            <path d="M5 12l5 5 9-11" stroke="#7be0b1" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="#ff9a9a" strokeWidth="2.4" strokeLinecap="round"/>
          </svg>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: '#fff', lineHeight: 1.35 }}>{label}</div>
        {hint && <div style={{
          fontSize: 11, color: 'rgba(255,255,255,0.5)',
          marginTop: 3, lineHeight: 1.4,
        }}>{hint}</div>}
      </div>
    </div>
  );

  const natLabel = (t) => {
    if (t === 'cone' || t === 'open') return tr('call.diag.nat_good_hint');
    if (t === 'symmetric') return tr('call.diag.nat_symmetric_hint');
    return tr('call.diag.nat_unknown_hint');
  };

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 230,
      background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      padding: '0 12px',
      paddingBottom: 'max(28px, env(safe-area-inset-bottom, 0px))',
      animation: 'fade-up 0.2s ease',
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: '100%', maxWidth: 460, background: 'var(--sheet)',
        boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.1), 0 32px 80px rgba(0,0,0,0.7)',
        borderRadius: 24, padding: '20px 18px',
        maxHeight: 'min(85vh, 85dvh)', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#fff' }}>{tr('call.diag.title')}</div>
          <button onClick={onClose} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'rgba(255,255,255,0.4)', fontSize: 20, padding: '0 4px',
          }}>✕</button>
        </div>

        {running && (
          <div style={{ padding: '24px 8px', textAlign: 'center' }}>
            <div style={{
              width: 28, height: 28, margin: '0 auto 12px',
              borderRadius: '50%', border: '2px solid rgba(255,255,255,0.15)',
              borderTopColor: '#7be0b1', animation: 'spin 0.9s linear infinite',
            }} />
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>
              {tr('call.diag.probing')}
            </div>
          </div>
        )}

        {!running && report && !report.error && (
          <>
            <Row
              ok={report.supported}
              label={tr('call.diag.row_webrtc')}
              hint={report.supported ? null : tr('call.diag.row_webrtc_hint')}
            />
            <Row
              ok={report.secureContext}
              label={tr('call.diag.row_https')}
              hint={report.secureContext ? null : tr('call.diag.row_https_hint')}
            />
            <Row
              ok={report.micPermission === 'granted'}
              neutral={report.micPermission === 'unknown' || report.micPermission === 'prompt'}
              label={tr('call.diag.row_mic')}
              hint={
                report.micPermission === 'granted' ? tr('call.diag.mic_granted')
                : report.micPermission === 'denied' ? tr('call.diag.mic_denied')
                : report.micPermission === 'prompt' ? tr('call.diag.mic_prompt')
                : tr('call.diag.mic_unknown')
              }
            />
            <Row
              ok={report.stunReachable}
              label={tr('call.diag.row_stun')}
              hint={report.stunReachable
                ? tr('call.diag.stun_ok')
                : tr('call.diag.stun_blocked')}
            />
            <Row
              ok={report.natType === 'cone' || report.natType === 'open'}
              neutral={report.natType === 'unknown'}
              label={tr('call.diag.nat_label') + (report.natType === 'cone' ? tr('call.diag.nat_cone')
                : report.natType === 'symmetric' ? tr('call.diag.nat_symmetric')
                : report.natType === 'open' ? tr('call.diag.nat_open')
                : tr('call.diag.nat_unknown'))}
              hint={natLabel(report.natType)}
            />

            {Array.isArray(report.warnings) && report.warnings.length > 0 && (
              <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 12,
                background: 'rgba(255,255,255,0.04)',
                boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.7)',
                  marginBottom: 8, letterSpacing: 0.2 }}>{tr('call.diag.recommendations')}</div>
                {report.warnings.map((w, i) => (
                  <div key={i} style={{
                    fontSize: 12, lineHeight: 1.5,
                    color: w.level === 'red' ? '#ffb088' : '#ffe19a',
                    paddingLeft: 14, position: 'relative',
                    marginTop: i > 0 ? 6 : 0,
                  }}>
                    <span style={{
                      position: 'absolute', left: 0, top: 6,
                      width: 6, height: 6, borderRadius: '50%',
                      background: w.level === 'red' ? '#ff7a4d' : '#ffd166',
                    }} />
                    {w.text}
                  </div>
                ))}
              </div>
            )}

            <div style={{
              marginTop: 14, padding: '10px 14px', borderRadius: 10,
              background: 'rgba(255,255,255,0.03)',
              fontSize: 11, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5,
            }}>
              {tr('call.diag.footer_explainer')}
            </div>
          </>
        )}

        {!running && report && report.error && (
          <div style={{ padding: 18, fontSize: 13, color: '#ffb088', textAlign: 'center' }}>
            {tr('call.diag.run_failed')}{report.error}
          </div>
        )}

        {/* Pre-flight footer: confirm/cancel buttons. Confirm only enabled
            when the report is at least 'degraded' (yellow warnings = let user
            decide; red errors = block, only Cancel). */}
        {mode === 'pre-flight' && (
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <button onClick={onClose} style={{
              flex: 1, minHeight: 46, borderRadius: 12, border: 'none', cursor: 'pointer',
              background: 'rgba(255,255,255,0.06)',
              boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.12)',
              color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 500, fontFamily: 'inherit',
            }}>{tr('common.cancel')}</button>
            <button
              onClick={() => { if (canConfirm && onConfirm) { onClose(); onConfirm(); } }}
              disabled={!canConfirm}
              title={canConfirm ? tr('call.diag.confirm_ok_title') : (running ? tr('call.diag.confirm_running_title') : tr('call.diag.confirm_blocked_title'))}
              style={{
                flex: 1.4, minHeight: 46, borderRadius: 12, border: 'none',
                cursor: canConfirm ? 'pointer' : 'not-allowed',
                opacity: canConfirm ? 1 : 0.5,
                background: canConfirm
                  ? 'rgba(80,180,140,0.28)'
                  : 'rgba(80,180,140,0.10)',
                boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.5)' + (canConfirm ? ', 0 0 18px rgba(123,224,177,0.18)' : ''),
                color: canConfirm ? '#a8efc8' : 'rgba(168,239,200,0.6)',
                fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
              }}>
              {running ? tr('call.diag.confirm_running')
                : readiness === 'degraded' ? tr('call.diag.confirm_degraded')
                : tr('call.diag.confirm_ready')}
            </button>
          </div>
        )}

        {/* Post-failure footer: single close button. */}
        {mode === 'post-failure' && (
          <div style={{ display: 'flex', marginTop: 18 }}>
            <button onClick={onClose} style={{
              flex: 1, minHeight: 46, borderRadius: 12, border: 'none', cursor: 'pointer',
              background: 'rgba(255,255,255,0.06)',
              boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.12)',
              color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 500, fontFamily: 'inherit',
            }}>{tr('common.close')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Blob bubble: image (thumb → full), voice (player), or file card.
function BlobBubble({ msg, palette, mine, onBlobUrl, onOpenFullscreen }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const blob = msg.blob;
  if (!blob) return null;

  if (blob.undecryptable) {
    return (
      <div style={{
        margin: '2px 0 4px', padding: '10px 12px', borderRadius: 14,
        background: 'rgba(255,255,255,0.06)', fontSize: 12, color: 'var(--tx-60)',
        fontStyle: 'italic',
      }}>{t('blob.undecryptable')}</div>
    );
  }

  if (blob.mime && blob.mime.startsWith('image/')) {
    return <ImageBubble msg={msg} palette={palette} mine={mine}
                        onBlobUrl={onBlobUrl} onOpenFullscreen={onOpenFullscreen} />;
  }
  if (blob.mime && blob.mime.startsWith('audio/') && blob.kind === 'voice') {
    return <VoiceBubble msg={msg} palette={palette} mine={mine} onBlobUrl={onBlobUrl} />;
  }
  return <FileBubble msg={msg} palette={palette} mine={mine} onBlobUrl={onBlobUrl} />;
}

function ImageBubble({ msg, palette, mine, onBlobUrl, onOpenFullscreen }) {
  const blob = msg.blob;
  const [fullUrl, setFullUrl] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const thumbSrc = blob.thumb ? 'data:image/jpeg;base64,' + blob.thumb : null;

  // Kick off the full download on mount (lazily — only once).
  React.useEffect(() => {
    let cancel = false;
    if (!onBlobUrl) return;
    setLoading(true);
    onBlobUrl(msg).then(url => {
      if (cancel) return;
      setFullUrl(url || null);
    }).catch(() => {
      if (cancel) return;
    }).finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [msg.id]);

  const src = fullUrl || thumbSrc;
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (fullUrl && onOpenFullscreen) onOpenFullscreen(fullUrl);
      }}
      style={{
        margin: '2px 0 4px', borderRadius: 14, overflow: 'hidden',
        background: 'rgba(0,0,0,0.25)',
        maxWidth: 260, maxHeight: 320, position: 'relative',
        cursor: fullUrl ? 'zoom-in' : 'default',
      }}>
      {src ? (
        <img src={src} alt={blob.name || ''} draggable={false} style={{
          display: 'block', width: '100%', height: 'auto', maxHeight: 320,
          objectFit: 'cover',
          filter: fullUrl ? 'none' : 'blur(4px)',
          transition: 'filter 0.25s ease',
        }} />
      ) : (
        <div style={{ width: 220, height: 160, display: 'flex', alignItems: 'center',
          justifyContent: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>
          {_i18nT('blob.img_loading', 'загрузка…')}
        </div>
      )}
      {loading && !fullUrl && (
        <div style={{
          position: 'absolute', top: 6, right: 6,
          width: 10, height: 10, borderRadius: '50%',
          background: '#fff', opacity: 0.6,
          animation: 'pulse-dot 1.2s ease-in-out infinite',
        }} />
      )}
    </div>
  );
}

function FileBubble({ msg, palette, mine, onBlobUrl }) {
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const p = usePalette(palette);
  const blob = msg.blob;
  const [busy, setBusy] = React.useState(false);
  const download = async (e) => {
    e.stopPropagation();
    if (!onBlobUrl || busy) return;
    setBusy(true);
    try {
      const url = await onBlobUrl(msg);
      if (!url) return;
      const a = document.createElement('a');
      a.href = url;
      a.download = blob.name || 'file';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.warn('download failed', err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div onClick={download} style={{
      margin: '2px 0 4px', padding: '10px 12px', borderRadius: 14,
      display: 'flex', alignItems: 'center', gap: 12,
      background: mine ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)',
      cursor: busy ? 'wait' : 'pointer', minWidth: 200, maxWidth: 280,
    }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10, flexShrink: 0,
        background: 'rgba(255,255,255,0.08)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <FileIcon size={18} color="#fff" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 600, color: mine ? p.text : '#fff',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{blob.name || t('blob.file_fallback')}</div>
        <div style={{
          fontSize: 11, color: mine ? (p.text === '#ffffff' ? 'rgba(255,255,255,0.7)' : 'rgba(10,10,16,0.55)')
                                    : 'rgba(255,255,255,0.5)',
          fontFamily: "'Geist Mono', monospace", letterSpacing: 0.2,
        }}>{formatBytes(blob.size || 0)}</div>
      </div>
      <div style={{ flexShrink: 0, opacity: busy ? 0.4 : 1 }}>
        <DownloadIcon size={16} color={mine ? p.text : '#fff'} />
      </div>
    </div>
  );
}

function VoiceBubble({ msg, palette, mine, onBlobUrl }) {
  const p = usePalette(palette);
  const blob = msg.blob;
  const audioRef = React.useRef(null);
  const [playing, setPlaying] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const waveform = Array.isArray(blob.waveform) && blob.waveform.length > 0
    ? blob.waveform
    : new Array(32).fill(0.2);
  const durationMs = Math.max(1, blob.durationMs || 1000);

  const toggle = async (e) => {
    e.stopPropagation();
    if (!ready) {
      if (!onBlobUrl || loading) return;
      setLoading(true);
      try {
        const url = await onBlobUrl(msg);
        if (!url) return;
        const a = audioRef.current || new Audio();
        if (!audioRef.current) audioRef.current = a;
        a.src = url;
        a.onplay = () => setPlaying(true);
        a.onpause = () => setPlaying(false);
        a.onended = () => { setPlaying(false); setProgress(0); };
        a.ontimeupdate = () => {
          const d = a.duration || (durationMs / 1000);
          setProgress(Math.min(1, (a.currentTime || 0) / (d || 1)));
        };
        setReady(true);
        await a.play();
      } catch (err) {
        console.warn('voice play failed', err);
      } finally {
        setLoading(false);
      }
      return;
    }
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) { try { await a.play(); } catch {} }
    else { try { a.pause(); } catch {} }
  };

  // Stop the audio if the bubble unmounts (room change, etc).
  React.useEffect(() => () => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    } catch {}
  }, []);

  const totalSec = Math.round(durationMs / 1000);
  const playedBars = Math.round(progress * waveform.length);

  return (
    <div style={{
      margin: '2px 0 4px', padding: '8px 12px', borderRadius: 16,
      display: 'flex', alignItems: 'center', gap: 10,
      background: mine ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)',
      minWidth: 220, maxWidth: 280,
    }}>
      <button onClick={toggle} aria-label={playing ? 'pause' : 'play'} style={{
        width: 34, height: 34, borderRadius: '50%', border: 'none', cursor: 'pointer',
        background: mine ? 'rgba(255,255,255,0.85)' : p.accent,
        color: mine ? (p.text === '#ffffff' ? '#0a0a10' : p.text) : p.text,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 4px 12px rgba(0,0,0,0.25)',
        flexShrink: 0,
      }}>
        {playing
          ? <PauseIcon size={14} color={mine && p.text === '#ffffff' ? '#0a0a10' : (mine ? p.text : p.text)} />
          : <PlayIcon size={14} color={mine && p.text === '#ffffff' ? '#0a0a10' : (mine ? p.text : p.text)} />}
      </button>
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', gap: 2,
        height: 28,
      }}>
        {waveform.map((v, i) => {
          const h = Math.max(3, Math.round(v * 24));
          const active = i < playedBars;
          return (
            <span key={i} style={{
              width: 3, height: h, borderRadius: 2, flexShrink: 0,
              background: active
                ? (mine ? (p.text === '#ffffff' ? '#fff' : p.text) : p.a)
                : (mine ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)'),
              transition: 'background 0.1s linear',
            }} />
          );
        })}
      </div>
      <span style={{
        fontFamily: "'Geist Mono', monospace", fontSize: 11,
        color: mine ? (p.text === '#ffffff' ? 'rgba(255,255,255,0.8)' : 'rgba(10,10,16,0.6)')
                    : 'rgba(255,255,255,0.6)',
        letterSpacing: 0.2, flexShrink: 0,
      }}>{formatMmSs(Math.max(0, Math.round((1 - progress) * totalSec)))}</span>
      {loading && (
        <span style={{
          width: 8, height: 8, borderRadius: '50%', background: '#fff', opacity: 0.6,
          animation: 'pulse-dot 1.2s ease-in-out infinite', flexShrink: 0,
        }} />
      )}
    </div>
  );
}

// ── small utilities + icons used by ChatScreen blob UI ──────
function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 1024) return n + ' ' + _i18nT('blob.byte_b', 'Б');
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' ' + _i18nT('blob.byte_kb', 'КБ');
  return (n / (1024 * 1024)).toFixed(2) + ' ' + _i18nT('blob.byte_mb', 'МБ');
}

function formatMmSs(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function PaperclipIcon({ size = 18, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M21 11l-9.5 9.5a5 5 0 11-7-7L13 5a3.4 3.4 0 015 5l-9 9a1.8 1.8 0 11-2.5-2.5l8-8"
        stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function MicIcon({ size = 18, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke={color} strokeWidth="1.8"/>
      <path d="M5 11a7 7 0 0014 0M12 18v3" stroke={color} strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}
function PlayIcon({ size = 14, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M7 4l13 8-13 8V4z" />
    </svg>
  );
}
function PauseIcon({ size = 14, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}
function DownloadIcon({ size = 16, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M12 4v12m0 0l-4-4m4 4l4-4M5 20h14" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function FileIcon({ size = 18, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M7 3h7l5 5v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z"
        stroke={color} strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M14 3v5h5" stroke={color} strokeWidth="1.6" strokeLinejoin="round"/>
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────
// Quick-reaction palette for the long-press menu. Kept short so the row fits
// one line on the narrowest mobile screen.
const REACTION_EMOJIS = ['👍', '❤️', '😂', '🔥', '👀', '😢'];

function MessageActionMenu({ palette, msg, isMine, onQuote, onDelete, onReact, onClose }) {
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const p = usePalette(palette);
  const preview = (msg.text || '').slice(0, 120);
  return (
    <div onPointerDown={onClose} style={{
      position: 'absolute', inset: 0, zIndex: 50,
      background: 'rgba(6,6,10,0.55)', backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      animation: 'fade-up 0.16s ease',
    }}>
      <div onPointerDown={(e) => e.stopPropagation()} style={{
        width: 'calc(100% - 24px)', maxWidth: 360, marginBottom: 24,
        borderRadius: 22, overflow: 'hidden',
        background: 'rgba(20,20,28,0.92)',
        backdropFilter: 'blur(40px) saturate(180%)',
        WebkitBackdropFilter: 'blur(40px) saturate(180%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 -2px 30px rgba(0,0,0,0.55), 0 0 0 0.5px rgba(255,255,255,0.10)',
      }}>
        {/* Quick-reactions row — sits ABOVE the menu items for one-tap reply. */}
        {onReact && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-around',
            padding: '10px 8px',
            borderBottom: '0.5px solid rgba(255,255,255,0.08)',
            gap: 4,
          }}>
            {REACTION_EMOJIS.map(e => (
              <button key={e}
                onClick={() => onReact(e)}
                style={{
                  width: 40, height: 40, borderRadius: 999, border: 'none',
                  cursor: 'pointer', background: 'transparent',
                  fontSize: 22, lineHeight: 1, padding: 0,
                  transition: 'transform 0.12s ease, background 0.12s ease',
                }}
                onMouseEnter={(ev) => { ev.currentTarget.style.background = 'rgba(255,255,255,0.08)'; ev.currentTarget.style.transform = 'scale(1.15)'; }}
                onMouseLeave={(ev) => { ev.currentTarget.style.background = 'transparent'; ev.currentTarget.style.transform = 'scale(1)'; }}
              >{e}</button>
            ))}
          </div>
        )}

        <div style={{
          padding: '12px 16px', fontSize: 12, color: 'var(--tx-60)',
          borderBottom: '0.5px solid rgba(255,255,255,0.08)',
          fontStyle: 'italic', maxHeight: 60, overflow: 'hidden',
          whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        }}>
          {preview}
        </div>

        <MenuItem
          icon={<Icon.Copy size={16} color="#fff" />}
          label={t('menu.copy')}
          onClick={() => {
            try { navigator.clipboard && navigator.clipboard.writeText(msg.text || ''); } catch {}
            onClose();
          }}
        />
        <MenuItem
          icon={<QuoteIcon />}
          label={t('menu.quote')}
          onClick={onQuote}
        />
        {isMine && (
          <MenuItem
            icon={<Icon.Eraser size={16} color="#ff7a7a" />}
            label={t('menu.delete')}
            danger
            onClick={onDelete}
          />
        )}
        <button onClick={onClose} style={{
          width: '100%', padding: '12px 16px', border: 'none', cursor: 'pointer',
          background: 'transparent', color: 'var(--tx-60)',
          fontSize: 13, fontWeight: 600, fontFamily: 'inherit',
          borderTop: '0.5px solid rgba(255,255,255,0.06)',
        }}>{t('common.cancel')}</button>
      </div>
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }) {
  return (
    <button onClick={onClick} style={{
      width: '100%', padding: '14px 16px', border: 'none', cursor: 'pointer',
      background: 'transparent', display: 'flex', alignItems: 'center', gap: 12,
      color: danger ? '#ff7a7a' : '#fff',
      fontSize: 14, fontWeight: 500, fontFamily: 'inherit',
      borderTop: '0.5px solid rgba(255,255,255,0.06)',
    }}>
      <div style={{ width: 22, display: 'flex', justifyContent: 'center' }}>{icon}</div>
      <span>{label}</span>
    </button>
  );
}

function QuoteIcon({ size = 16, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M7 7h4v4H7c0 3 2 4 4 4M13 7h4v4h-4c0 3 2 4 4 4"
        stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────
// SafetyNumbersModal — shows the 12-word session fingerprint so users can
// verify over a trusted channel (voice call, in-person) that no MITM swapped
// public keys. The fingerprint is computed in nee2p-app.jsx from both sides'
// ECDH + ML-KEM-768 pubkeys; if it's null we either don't have both sides'
// keys yet or the BIP-39 wordlist failed to load.
//
// Also surfaces the actual library posture for this session — KDF that fired
// for phrase derivation, X25519 source, and whether ML-KEM-768 is available —
// so the user can spot when something fell back to a weaker fallback.
function SafetyNumbersModal({ palette, fingerprint, onClose, checkedKeys, verifyKey, changedKeys,
                               expiresAt, totalSeconds, sessionHash, groupMax, participants }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  const now = useNow(true);

  // fingerprint is Array<{slot,label,friendly,words,hex,hasKem}> | legacy obj | null
  const list = Array.isArray(fingerprint)
    ? fingerprint
    : (fingerprint ? [fingerprint] : []);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const active = list[Math.min(activeIdx, list.length - 1)] || null;
  const words = active && Array.isArray(active.words) ? active.words : null;

  // copy-to-clipboard helper with transient label
  const [copiedKey, setCopiedKey] = React.useState(null);
  const copyText = (key, text) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(k => k === key ? null : k), 1800);
  };

  // Crypto library posture (lazily stamped by crypto.js)
  const HC = (typeof window !== 'undefined' && window.Nee2PCrypto) || {};
  const kdfMode      = HC.kdfMode      || null;
  const x25519Source = HC.x25519Source || null;
  const kemAvailable = HC.kemAvailable;

  const kdfBad     = kdfMode === 'pbkdf2';
  const x25519Bad  = x25519Source && x25519Source !== 'subtle';
  const kemBad     = kemAvailable === false;

  const kdfLabel = kdfMode === 'argon2id' ? 'Argon2id ✓'
    : kdfMode === 'pbkdf2' ? t('safety.kdf.fallback') : '…';
  const x25519Label = x25519Source === 'subtle' ? 'WebCrypto ✓'
    : x25519Source === 'noble' ? 'noble (fallback)'
    : x25519Source === 'stablelib' ? 'stablelib (fallback)'
    : x25519Source === 'unavailable' ? t('safety.source.unavailable') : '…';
  const kemLabel = kemAvailable === true ? t('safety.kem.available')
    : kemAvailable === false ? t('safety.kem.unavailable') : '…';

  // Session expiry
  const expirySeconds = expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0;
  const fmtExpiry = (() => {
    if (!expiresAt) return '—';
    const h = Math.floor(expirySeconds / 3600);
    const m = Math.floor((expirySeconds % 3600) / 60);
    if (h > 0) return `${h} ${t('time.left_hh')} ${m}${t('time.left_min')}`;
    if (m > 0) return `${m}${t('time.left_min')}`;
    return `${expirySeconds} ${t('time.sec_abbr')}`;
  })();

  // Participant count
  const ppl = Array.isArray(participants) ? participants : [];
  const onlineCount = ppl.filter(x => x.online).length || (groupMax === 2 ? 1 : 0);
  const participantStr = groupMax ? `${onlineCount} ${t('safety.of')} ${groupMax}` : '—';

  // Section label style
  const sectionLabel = {
    fontSize: 9.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.28)', fontFamily: 'var(--ff-mono)', marginBottom: 8,
  };
  const divider = { height: 0.5, background: 'rgba(255,255,255,0.07)', margin: '14px 0' };

  return (
    <div onPointerDown={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(6,6,10,0.65)', backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      padding: '0 10px 20px',
      animation: 'fade-up 0.16s ease',
    }}>
      <div onPointerDown={(e) => e.stopPropagation()} style={{
        width: '100%', maxWidth: 420,
        borderRadius: 22,
        background: 'rgba(14,14,20,0.97)',
        backdropFilter: 'blur(40px) saturate(180%)',
        WebkitBackdropFilter: 'blur(40px) saturate(180%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 -2px 40px rgba(0,0,0,0.6), 0 0 0 0.5px rgba(255,255,255,0.10)',
        overflowY: 'auto', maxHeight: '88vh',
      }}>

        {/* ── Header ── */}
        <div style={{ padding: '18px 18px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 10, display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              background: 'rgba(80,180,140,0.18)',
              boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.25)',
            }}>
              <Icon.Shield size={15} color="#7be0b1" />
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', letterSpacing: -0.2 }}>
              {t('chat.security')}
            </div>
          </div>
          <button aria-label={t('privacy.close')} onClick={onClose} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'rgba(255,255,255,0.3)', fontSize: 18, padding: '2px 6px',
          }}>✕</button>
        </div>

        <div style={{ padding: '8px 18px 0', fontSize: 12, color: 'var(--tx-60)', lineHeight: 1.45 }}>
          {list.length > 1
            ? t('safety.info.group')
            : t('safety.info.pair')}
        </div>

        <div style={{ padding: '14px 16px' }}>

          {/* ── Participant tabs (group) ── */}
          {list.length > 1 && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, overflowX: 'auto' }}
              className="no-scrollbar">
              {list.map((fp, idx) => {
                const slotN = (fp.slot ?? 0) + 1;
                const display = fp.friendly ? (fp.friendly + ' · ' + slotN) : (fp.label || (t('slot.participant') + ' ' + slotN));
                return (
                  <button key={fp.slot} onClick={() => setActiveIdx(idx)} title={display}
                    style={{
                      padding: '6px 10px', borderRadius: 999, border: 'none', cursor: 'pointer',
                      background: idx === activeIdx ? 'rgba(120,180,255,0.18)' : 'rgba(255,255,255,0.05)',
                      color: idx === activeIdx ? '#cfe3ff' : 'var(--tx-80)',
                      fontSize: 11, fontFamily: 'var(--ff-mono)', letterSpacing: 0.3, fontWeight: 600, flexShrink: 0,
                      boxShadow: idx === activeIdx ? 'inset 0 0 0 0.5px rgba(150,200,255,0.45)' : 'inset 0 0 0 0.5px rgba(255,255,255,0.08)',
                    }}>{display}</button>
                );
              })}
            </div>
          )}

          <window.NeePrivacy.Open />
          {active && changedKeys[active.slot] && <p className="key-changed">{t('privacy.changed')}</p>}
          {/* ── 12 words ── */}
          {words ? (
            <>
              <div style={sectionLabel}>{t('safety.fp.label')}</div>
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5,
                fontFamily: 'var(--ff-mono)',
              }}>
                {words.map((w, i) => (
                  <div key={i} style={{
                    padding: '7px 5px', borderRadius: 9,
                    background: 'rgba(255,255,255,0.04)',
                    border: '0.5px solid rgba(255,255,255,0.08)',
                    fontSize: 11, color: '#fff', textAlign: 'center',
                    letterSpacing: 0.2, overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }} title={`${i + 1}. ${w}`}>
                    <span style={{ color: 'var(--tx-30)', marginRight: 3 }}>{i + 1}.</span>{w}
                  </div>
                ))}
              </div>

              {/* hex — click to copy */}
              <div onClick={() => copyText('hex', active.hex)}
                style={{
                  marginTop: 8, padding: '7px 10px', borderRadius: 9, cursor: 'pointer',
                  background: copiedKey === 'hex' ? 'rgba(123,224,177,0.08)' : 'rgba(255,255,255,0.03)',
                  border: `0.5px solid ${copiedKey === 'hex' ? 'rgba(123,224,177,0.25)' : 'rgba(255,255,255,0.07)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                }}>
                <span style={{ fontFamily: 'var(--ff-mono)', fontSize: 9.5, color: 'var(--tx-40)',
                  letterSpacing: 0.4, wordBreak: 'break-all', flex: 1 }}>{active.hex}</span>
                <span style={{ fontSize: 10, color: copiedKey === 'hex' ? '#7be0b1' : 'var(--tx-30)',
                  flexShrink: 0, fontWeight: 600 }}>{copiedKey === 'hex' ? '✓' : t('safety.copy_short')}</span>
              </div>
            </>
          ) : (
            <div style={{ padding: '16px 0', fontSize: 12, color: 'var(--tx-60)', textAlign: 'center' }}>
              {t('safety.fp.pending')}
            </div>
          )}

          <div style={divider} />

          {active && <window.NeePrivacy.Verify key={active.hex} fp={active}
            verified={checkedKeys[active.slot]===active.hex} onVerify={match=>verifyKey(active,match)}/>}
          {/* ── How to verify ── */}
          <div style={sectionLabel}>{t('safety.section.howto')}</div>
          {[
            t('safety.howto.step1'),
            t('safety.howto.step2'),
            t('safety.howto.step3'),
          ].map((step, i) => (
            <div key={i} style={{
              display: 'flex', gap: 10, marginBottom: 8, alignItems: 'flex-start',
            }}>
              <div style={{
                flexShrink: 0, width: 20, height: 20, borderRadius: 6, marginTop: 1,
                background: 'rgba(123,224,177,0.1)', boxShadow: 'inset 0 0 0 0.5px rgba(123,224,177,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700, color: '#7be0b1', fontFamily: 'var(--ff-mono)',
              }}>{i + 1}</div>
              <div style={{ fontSize: 12, color: 'var(--tx-80)', lineHeight: 1.5, fontWeight: 300 }}>{step}</div>
            </div>
          ))}
          <div style={{
            marginTop: 4, padding: '8px 10px', borderRadius: 9,
            background: 'rgba(255,180,80,0.10)', border: '0.5px solid rgba(255,180,80,0.25)',
            fontSize: 11, color: '#ffd29a', lineHeight: 1.45,
          }}>
            ⚠ {t('safety.fp.warn')}
          </div>

          <div style={divider} />

          {/* ── Session ── */}
          <div style={sectionLabel}>{t('safety.section.session')}</div>
          <div style={{
            borderRadius: 10, overflow: 'hidden',
            border: '0.5px solid rgba(255,255,255,0.08)',
          }}>
            {[
              { label: t('safety.session.expires'),    value: fmtExpiry,       key: null },
              { label: t('safety.session.participants'),  value: participantStr,  key: null },
              { label: t('safety.session.id'), value: sessionHash
                ? `${sessionHash.slice(0,6)}…${sessionHash.slice(-6)}`
                : '—',                                         key: 'hash' },
            ].map(({ label, value, key }, i, arr) => (
              <div key={label}
                onClick={key === 'hash' && sessionHash ? () => copyText('hash', sessionHash) : undefined}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '9px 12px',
                  background: i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.01)',
                  borderBottom: i < arr.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none',
                  cursor: key === 'hash' ? 'pointer' : 'default',
                }}>
                <span style={{ fontSize: 11, color: 'var(--tx-50)', fontFamily: 'var(--ff-mono)', letterSpacing: 0.2 }}>{label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11.5, color: '#fff', fontFamily: 'var(--ff-mono)', fontWeight: 500 }}>{value}</span>
                  {key === 'hash' && (
                    <span style={{ fontSize: 10, color: copiedKey === 'hash' ? '#7be0b1' : 'var(--tx-30)', fontWeight: 600 }}>
                      {copiedKey === 'hash' ? '✓' : t('safety.copy_short')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={divider} />

          {/* ── Encryption stack ── */}
          <div style={sectionLabel}>{t('safety.section.crypto')}</div>
          <div style={{
            borderRadius: 10, overflow: 'hidden',
            border: '0.5px solid rgba(255,255,255,0.08)',
          }}>
            {[
              { name: 'Argon2id',     desc: t('safety.crypto.argon_desc'),  bad: kdfBad, note: kdfBad ? t('safety.kdf.fallback') : null },
              { name: 'X25519',       desc: t('safety.crypto.x25519_desc'), bad: x25519Bad, note: x25519Bad ? x25519Label : null },
              { name: 'ML-KEM-768',   desc: t('safety.crypto.kem_desc'),    bad: kemBad, note: kemBad ? t('safety.kem.missing_short') : null },
              { name: 'AES-256-GCM',  desc: t('safety.crypto.aes_desc'),    bad: false, note: null },
            ].map(({ name, desc, bad, note }, i, arr) => (
              <div key={name} style={{
                display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 12px',
                background: i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.01)',
                borderBottom: i < arr.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none',
              }}>
                <span style={{
                  flexShrink: 0, fontFamily: 'var(--ff-mono)', fontSize: 10.5, fontWeight: 700,
                  color: bad ? '#ffd29a' : '#7be0b1', minWidth: 88, paddingTop: 1,
                }}>{name}</span>
                <div>
                  <div style={{ fontSize: 11, color: bad ? '#ffd29a' : 'var(--tx-70)', lineHeight: 1.4, fontWeight: 300 }}>
                    {note ? `${note} — ` : ''}{desc}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {active && !active.hasKem && (
            <div style={{
              marginTop: 8, padding: '8px 10px', borderRadius: 9,
              background: 'rgba(255,180,80,0.10)', border: '0.5px solid rgba(255,180,80,0.25)',
              fontSize: 11, color: '#ffd29a', lineHeight: 1.4,
            }}>
              ⚠ {t('info.tenet.pq.title')}: {t('safety.kem.unavailable')}
            </div>
          )}

          <div style={divider} />

          {/* ── Открытый код ── */}
          <div style={sectionLabel}>{t('welcome.opensource')}</div>
          <div style={{ fontSize: 12, color: 'var(--tx-50)', lineHeight: 1.5, marginBottom: 10, fontWeight: 300 }}>
            {t('clone.why.verify.desc')}.
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { label: 'GitHub', href: 'https://github.com/www7man/Nee2P' },
              { label: t('safety.link.trust'), href: './trust.html' },
            ].map(({ label, href }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                style={{
                  flex: 1, padding: '9px 10px', borderRadius: 10, textDecoration: 'none',
                  background: 'rgba(255,255,255,0.04)',
                  boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.09)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  fontSize: 11.5, fontWeight: 500, color: 'rgba(255,255,255,0.65)',
                }}>
                {label}
                <Icon.Arrow size={10} color="rgba(255,255,255,0.3)" />
              </a>
            ))}
          </div>

        </div>

        <button onClick={onClose} style={{
          width: '100%', padding: '14px 16px', border: 'none', cursor: 'pointer',
          background: 'transparent', color: '#fff',
          fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
          borderTop: '0.5px solid rgba(255,255,255,0.08)',
        }}>{t('common.done')}</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function InfoScreen({ palette, onBack }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;

  const tenets = [
    { icon: Icon.Lock,     title: t('info.tenet.e2e.title'),
      body: t('info.tenet.e2e.body') },
    { icon: Icon.NoServer, title: t('info.tenet.nothing.title'),
      body: t('info.tenet.nothing.body') },
    { icon: Icon.Ghost,    title: t('info.tenet.noreg.title'),
      body: t('info.tenet.noreg.body') },
    { icon: Icon.Key,      title: t('info.tenet.pwd.title'),
      body: t('info.tenet.pwd.body') },
    { icon: Icon.Eraser,   title: t('info.tenet.timer.title'),
      body: t('info.tenet.timer.body') },
    { icon: Icon.Shield,   title: t('info.tenet.pq.title'),
      body: t('info.tenet.pq.body') },
    { icon: Icon.Bolt,     title: t('info.tenet.nometa.title'),
      body: t('info.tenet.nometa.body') },
  ];

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 0 30px', position: 'relative' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 22px' }}>
        <div onClick={onBack} style={{
          width: 38, height: 38, borderRadius: 12,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </div>
        <Logo size={9} palette={palette} />
        <div style={{ width: 38 }} />
      </div>

      <div style={{ padding: '18px 22px 8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <Icon.Shield size={16} color="rgba(255,255,255,0.7)" />
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)',
            letterSpacing: 0.6, textTransform: 'uppercase' }}>
            {t('info.kicker')}
          </span>
        </div>
        <h1 style={{
          margin: 0, fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontWeight: 400, fontSize: 38, lineHeight: 1.0, letterSpacing: -0.8,
          color: '#fff',
        }}>
          {t('info.heading_top')}<br/>
          <span style={{ color: 'rgba(255,255,255,0.5)' }}>{t('info.heading_bottom')}</span>
        </h1>
      </div>

      <div className="no-scrollbar" style={{
        flex: 1, overflowY: 'auto', padding: '14px 16px 8px',
        display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        {tenets.map((tn, i) => {
          const Ic = tn.icon;
          return (
            <Glass key={i} radius={20} padding="14px 16px">
              <div style={{ display: 'flex', gap: 14 }}>
                <div style={{
                  flexShrink: 0,
                  width: 38, height: 38, borderRadius: 12,
                  background: 'rgba(255,255,255,0.08)',
                  border: '0.5px solid rgba(255,255,255,0.12)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
                }}>
                  <Ic size={16} color="#fff" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#fff',
                    letterSpacing: -0.2, marginBottom: 4 }}>
                    {tn.title}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.62)',
                    lineHeight: 1.45, letterSpacing: -0.05 }}>
                    {tn.body}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', paddingTop: 2 }}>
                  <span style={{
                    fontFamily: 'Geist Mono, ui-monospace, monospace', fontSize: 10,
                    color: 'rgba(255,255,255,0.3)', letterSpacing: 0.5,
                  }}>{String(i + 1).padStart(2, '0')}</span>
                </div>
              </div>
            </Glass>
          );
        })}

        <div style={{ padding: '14px 6px 0' }}>
          <div style={{
            fontSize: 11, color: 'rgba(255,255,255,0.4)', lineHeight: 1.55,
            letterSpacing: -0.05,
          }}>
            <b style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 600 }}>{t('info.algorithm_label')}</b> {t('info.algorithm_body')}
            <br/><br/>
            <b style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 600 }}>{t('info.trust_label')}</b> {t('info.trust_body')}
          </div>
        </div>
      </div>

      <div style={{ padding: '8px 22px 0' }}>
        <GlassButton primary palette={palette} onClick={onBack}
          icon={<Icon.Check size={14} color="#0a0a10" />}>
          {t('common.done')}
        </GlassButton>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function ExpiredScreen({ palette, onRestart, reason }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 22px 30px', position: 'relative' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ width: 38 }} />
        <Logo size={9} palette={palette} />
        <div style={{ width: 38 }} />
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center' }}>

        <div style={{
          width: 90, height: 90, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          border: '1px dashed rgba(255,255,255,0.18)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 28,
        }}>
          <Icon.Eraser size={32} color="rgba(255,255,255,0.6)" />
        </div>

        <div style={{ fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 36, lineHeight: 1.05, fontWeight: 400, letterSpacing: -0.6,
          textAlign: 'center' }}>
          {t('expired.title_top')}<br/>
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>{t('expired.title_bottom')}</span>
        </div>

        <div style={{ marginTop: 16, fontSize: 13, color: 'rgba(255,255,255,0.55)',
          textAlign: 'center', maxWidth: 300, lineHeight: 1.5 }}>
          {reason || t('expired.reason_default')}
        </div>
      </div>

      <GlassButton primary palette={palette} onClick={onRestart}
        icon={<Icon.Plus size={16} color={p.text} />}>
        {t('expired.open_new')}
      </GlassButton>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// ShareScreen — shown right after a successful create. Displays the code,
// session expiry, partner status. User can close the tab and come back later;
// the relay holds the slot until expiry.
function ShareScreen({ palette, hash, phrase, expiresAt,
                       slots, mySlot, paired, groupMax = 2, participants = null,
                       onEnterChat, onCancel }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  // Local 1-Hz ticker — keeps the expiry countdown live without re-rendering
  // the whole App every second. (Was previously a `nowMs` prop driven by App.)
  const nowMs = useNow(true);
  const [copied, setCopied] = React.useState(false);
  // mySlot is a NUMBER. For 2-party rooms slots come back in legacy {A,B}
  // shape; for groups it's an Array. peerClaimed means "any other slot is
  // claimed" in both shapes (true once at least one partner has joined).
  const peerClaimed = (() => {
    if (Array.isArray(slots)) {
      return slots.some((s, i) => i !== mySlot && s && s.claimed);
    }
    if (slots && typeof slots === 'object') {
      const peerKey = mySlot === 0 ? 'B' : 'A';
      return !!slots[peerKey]?.claimed;
    }
    return false;
  })();

  const copyValue = phrase || hash;
  const onCopy = () => {
    try { navigator.clipboard && navigator.clipboard.writeText(copyValue); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const left = Math.max(0, Math.floor(((expiresAt || 0) - (nowMs || Date.now())) / 1000));
  const days = Math.floor(left / 86400);
  const hrs = Math.floor((left % 86400) / 3600);
  const mins = Math.floor((left % 3600) / 60);
  const ttlLabel = days >= 1
    ? `${days}${t('time.left_d')}${hrs}${t('time.left_hh')}`
    : hrs >= 1
      ? `${hrs}${t('time.left_h')}${mins}${t('time.left_m')}`
      : `${mins}${t('time.left_m')}`;

  return (
    <div className="no-scrollbar" style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '20px 18px 24px', position: 'relative', overflowY: 'auto' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div onClick={onCancel} style={{
          width: 38, height: 38, borderRadius: 12,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </div>
        <Logo size={9} palette={palette} />
        <div style={{ width: 38 }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
        <Glass radius={9999} padding="6px 12px">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 10,
            fontWeight: 500, color: 'var(--tx-60)', letterSpacing: 1.2,
            textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
            <span style={{ position: 'relative', display: 'inline-block', width: 6, height: 6 }}>
              <span style={{ position: 'absolute', inset: 0, borderRadius: '50%',
                background: paired ? '#3dff9a' : p.a,
                boxShadow: paired ? '0 0 10px rgba(61,255,154,0.7)' : `0 0 10px ${p.a}`,
                animation: 'pulse-dot 1.6s ease-in-out infinite' }} />
            </span>
            {paired ? t('share.status_both') : (peerClaimed ? t('share.status_peer_in') : t('share.status_waiting'))}
          </div>
        </Glass>
      </div>

      <div style={{ textAlign: 'center', marginTop: 14 }}>
        <div style={{ fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 32, lineHeight: 1.0, fontWeight: 400, letterSpacing: -0.6 }}>
          {t('share.code_title')}
        </div>
        <div style={{ marginTop: 6, fontSize: 12, color: 'var(--tx-60)',
          letterSpacing: -0.05, maxWidth: 300, margin: '6px auto 0' }}>
          {t('share.code_desc_prefix')} <b style={{ color: 'var(--tx-100)' }}>{ttlLabel}</b>.
        </div>
      </div>

      {/* phrase preview, if any */}
      {phrase && (
        <div style={{ marginTop: 12 }}>
          <Glass radius={16} padding="10px 14px">
            <div style={{ fontSize: 9.5, color: 'var(--tx-40)', letterSpacing: 1.4,
              textTransform: 'uppercase', textAlign: 'center', marginBottom: 6,
              fontFamily: "'Geist Mono', monospace" }}>
              {t('share.phrase_label')}
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, textAlign: 'center',
              color: 'var(--tx-100)', wordBreak: 'break-word' }}>
              {phrase}
            </div>
          </Glass>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <Glass radius={20} padding="18px 14px" strong>
          <div style={{ fontSize: 9.5, color: 'var(--tx-40)', letterSpacing: 1.4,
            textTransform: 'uppercase', textAlign: 'center', marginBottom: 12,
            fontFamily: "'Geist Mono', monospace" }}>
            {t('share.hash_label')}
          </div>
          <HashDisplay hash={hash} big palette={palette} />
          <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
            <button onClick={onCopy}
              style={{
                flex: 1, height: 40, border: 'none', cursor: 'pointer',
                borderRadius: 14, background: 'rgba(255,255,255,0.08)',
                color: '#fff', fontSize: 12, fontWeight: 600, fontFamily: 'inherit',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 0.5px rgba(255,255,255,0.10)',
                letterSpacing: 0.4, textTransform: 'uppercase',
              }}>
              {copied
                ? <><Icon.Check size={13} color={p.a} /> {t('created.copied').toLowerCase()}</>
                : <><Icon.Copy size={13} /> {phrase ? t('sharecard.copy_phrase_short') : t('sharecard.copy_hash_short')}</>}
            </button>
            <button onClick={async () => {
              try {
                if (navigator.share) {
                  await navigator.share({ title: 'Nee2P. session', text: copyValue });
                } else {
                  navigator.clipboard && navigator.clipboard.writeText(copyValue);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                }
              } catch {}
            }} style={{
              width: 40, height: 40, border: 'none', cursor: 'pointer',
              borderRadius: 14, background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 0.5px rgba(255,255,255,0.10)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 3v13M12 3l-4 4M12 3l4 4M5 14v5a2 2 0 002 2h10a2 2 0 002-2v-5"
                  stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </Glass>
      </div>

      <div style={{ flex: 1, minHeight: 14 }} />

      <GlassButton primary palette={palette} onClick={onEnterChat}
        icon={<Icon.Arrow size={16} color={p.text} />}>
        {paired ? t('share.enter_chat') : t('share.open_chat_alone')}
      </GlassButton>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// LockedScreen — both slots already claimed by other passwords.
function LockedScreen({ palette, onBack }) {
  const p = usePalette(palette);
  const [lang] = window.Nee2Pi18n.useLang();
  const t = window.Nee2Pi18n.t;
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px 22px 30px', position: 'relative' }}>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div onClick={onBack} style={{
          width: 38, height: 38, borderRadius: 12,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <Icon.Arrow size={16} color="#fff" dir="left" />
        </div>
        <Logo size={9} palette={palette} />
        <div style={{ width: 38 }} />
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center' }}>

        <div style={{
          width: 90, height: 90, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          border: '1px dashed rgba(255,255,255,0.18)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 28,
        }}>
          <Icon.Lock size={36} color="rgba(255,255,255,0.6)" />
        </div>

        <div style={{ fontFamily: "'Instrument Serif', serif", fontStyle: 'italic',
          fontSize: 32, lineHeight: 1.05, fontWeight: 400, letterSpacing: -0.6,
          textAlign: 'center' }}>
          {t('locked.title_top')}<br/>
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>{t('locked.title_bottom')}</span>
        </div>

        <div style={{ marginTop: 16, fontSize: 13, color: 'rgba(255,255,255,0.55)',
          textAlign: 'center', maxWidth: 300, lineHeight: 1.5 }}>
          {t('locked.message')}
        </div>
      </div>

      <GlassButton primary palette={palette} onClick={onBack}
        icon={<Icon.Arrow size={16} color={p.text} dir="left" />}>
        {t('locked.back_home')}
      </GlassButton>
    </div>
  );
}

Object.assign(window, {
  WelcomeScreen, CreatedScreen, JoinScreen, WaitingScreen,
  ChatScreen, InfoScreen, ExpiredScreen, ShareScreen, LockedScreen, ConnectOrb,
});
