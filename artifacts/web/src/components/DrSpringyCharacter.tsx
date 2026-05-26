export type CharacterScene = "desk_idle" | "desk_busy" | "sleeping";

// ─── Shared springbok head (face-forward view) ─────────────────────────────────
// Used in both desk and sleeping scenes.
// cx/cy = centre of the head ellipse in the parent coordinate space.
function SpringbokHead({
  cx,
  cy,
  scale = 1,
  eyesClosed = false,
}: {
  cx: number;
  cy: number;
  scale?: number;
  eyesClosed?: boolean;
}) {
  const s = scale;
  const x = (dx: number) => cx + dx * s;
  const y = (dy: number) => cy + dy * s;
  const r = (v: number) => v * s;

  return (
    <g>
      {/* Head shape */}
      <ellipse cx={x(0)} cy={y(0)} rx={r(26)} ry={r(29)} fill="#C87941" />
      {/* Face lighter patch */}
      <ellipse cx={x(0)} cy={y(7)} rx={r(15)} ry={r(19)} fill="#D4956A" />
      {/* Dark forehead marking (springbok stripe) */}
      <ellipse cx={x(0)} cy={y(-18)} rx={r(9)} ry={r(6)} fill="#1A0A04" opacity="0.9" />

      {/* LEFT ear */}
      <ellipse cx={x(-26)} cy={y(-8)} rx={r(9)} ry={r(13)} fill="#C87941" />
      <ellipse cx={x(-26)} cy={y(-8)} rx={r(5)} ry={r(7.5)} fill="#E8A87C" />
      {/* RIGHT ear */}
      <ellipse cx={x(26)} cy={y(-8)} rx={r(9)} ry={r(13)} fill="#C87941" />
      <ellipse cx={x(26)} cy={y(-8)} rx={r(5)} ry={r(7.5)} fill="#E8A87C" />

      {/* LEFT horn */}
      <path
        d={`M${x(-8)},${y(-22)} C${x(-10)},${y(-31)} ${x(-15)},${y(-38)} ${x(-12)},${y(-47)}`}
        fill="none"
        stroke="#3D1F0A"
        strokeWidth={r(6)}
        strokeLinecap="round"
      />
      {/* RIGHT horn */}
      <path
        d={`M${x(8)},${y(-22)} C${x(10)},${y(-31)} ${x(15)},${y(-38)} ${x(12)},${y(-47)}`}
        fill="none"
        stroke="#3D1F0A"
        strokeWidth={r(6)}
        strokeLinecap="round"
      />

      {/* Snout */}
      <ellipse cx={x(0)} cy={y(17)} rx={r(11)} ry={r(7)} fill="#D4956A" />
      {/* Nose */}
      <ellipse cx={x(0)} cy={y(13)} rx={r(5.5)} ry={r(3.5)} fill="#5C2A0E" />
      <ellipse cx={x(-3)} cy={y(13)} rx={r(1.5)} ry={r(1.2)} fill="#2D1205" />
      <ellipse cx={x(3)} cy={y(13)} rx={r(1.5)} ry={r(1.2)} fill="#2D1205" />

      {/* Aviator glasses — dark teardrop lenses */}
      {/* Left lens */}
      <path
        d={`M${x(-23)},${y(-2)} Q${x(-12)},${y(-10)} ${x(-1)},${y(-2)} Q${x(-12)},${y(9)} ${x(-23)},${y(-2)}Z`}
        fill="rgba(0,0,0,0.84)"
      />
      <path
        d={`M${x(-23)},${y(-2)} Q${x(-12)},${y(-10)} ${x(-1)},${y(-2)} Q${x(-12)},${y(9)} ${x(-23)},${y(-2)}Z`}
        fill="none"
        stroke="#0D0D0D"
        strokeWidth={r(1.8)}
      />
      {/* Right lens */}
      <path
        d={`M${x(1)},${y(-2)} Q${x(12)},${y(-10)} ${x(23)},${y(-2)} Q${x(12)},${y(9)} ${x(1)},${y(-2)}Z`}
        fill="rgba(0,0,0,0.84)"
      />
      <path
        d={`M${x(1)},${y(-2)} Q${x(12)},${y(-10)} ${x(23)},${y(-2)} Q${x(12)},${y(9)} ${x(1)},${y(-2)}Z`}
        fill="none"
        stroke="#0D0D0D"
        strokeWidth={r(1.8)}
      />
      {/* Bridge */}
      <line x1={x(-1)} y1={y(-2)} x2={x(1)} y2={y(-2)} stroke="#0D0D0D" strokeWidth={r(2.5)} />
      {/* Temple arms */}
      <line x1={x(-23)} y1={y(-2)} x2={x(-35)} y2={y(0)} stroke="#0D0D0D" strokeWidth={r(2)} />
      <line x1={x(23)} y1={y(-2)} x2={x(35)} y2={y(0)} stroke="#0D0D0D" strokeWidth={r(2)} />
      {/* Lens shine */}
      <ellipse cx={x(-17)} cy={y(-5)} rx={r(4)} ry={r(2.5)} fill="rgba(255,255,255,0.1)" />
      <ellipse cx={x(7)} cy={y(-5)} rx={r(4)} ry={r(2.5)} fill="rgba(255,255,255,0.1)" />

      {/* Eyes — visible when open, invisible when closed */}
      {!eyesClosed ? (
        /* No irises — glasses cover eyes */
        null
      ) : (
        /* Closed eye arches over glasses when sleeping */
        <>
          <path
            d={`M${x(-22)},${y(-2)} Q${x(-12)},${y(-8)} ${x(-2)},${y(-2)}`}
            fill="none"
            stroke="#5C2A0E"
            strokeWidth={r(2.5)}
            strokeLinecap="round"
          />
          <path
            d={`M${x(2)},${y(-2)} Q${x(12)},${y(-8)} ${x(22)},${y(-2)}`}
            fill="none"
            stroke="#5C2A0E"
            strokeWidth={r(2.5)}
            strokeLinecap="round"
          />
        </>
      )}
    </g>
  );
}

// ─── Desk scene ────────────────────────────────────────────────────────────────
function DeskScene({ busy }: { busy: boolean }) {
  return (
    <g>
      {/* === CHAIR BACK === */}
      <rect x="50" y="62" width="60" height="52" rx="7" fill="#374151" />
      <rect x="54" y="66" width="52" height="45" rx="5" fill="#4B5563" />

      {/* === BODY / TORSO (seated, above desk) === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "50% 100%",
          animation: "spr-breathe 4.5s ease-in-out infinite",
        }}
      >
        {/* White coat outer shape */}
        <ellipse cx="80" cy="93" rx="36" ry="28" fill="#F3F4F6" />
        {/* Teal scrubs */}
        <ellipse cx="80" cy="96" rx="28" ry="23" fill="#0F766E" />
        {/* Coat lapels */}
        <path d="M62,72 L72,90 L80,82 L88,90 L98,72" fill="#0F766E" />
        <path d="M62,72 Q80,68 98,72" fill="#F3F4F6" />
        {/* Stethoscope */}
        <path
          d="M65,80 Q80,108 95,80"
          fill="none"
          stroke="#9CA3AF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="80" cy="108" r="5" fill="none" stroke="#9CA3AF" strokeWidth="2.5" />
        <circle cx="80" cy="108" r="2" fill="#9CA3AF" />
        {/* Name badge */}
        <rect x="62" y="88" width="36" height="17" rx="2.5" fill="white" stroke="#D1D5DB" strokeWidth="0.8" />
        <text x="80" y="96.5" textAnchor="middle" fontSize="4.2" fill="#0F766E" fontFamily="sans-serif" fontWeight="bold">
          DR. SPRINGY
        </text>
        <text x="80" y="101.5" textAnchor="middle" fontSize="2.8" fill="#6B7280" fontFamily="sans-serif">
          AI ASSISTANT
        </text>
      </g>

      {/* === LEFT UPPER ARM (sleeve) === */}
      <ellipse
        cx="44"
        cy="91"
        rx="13"
        ry="23"
        fill="#F3F4F6"
        transform="rotate(-8, 44, 91)"
      />

      {/* === RIGHT UPPER ARM (sleeve) === */}
      <ellipse
        cx="116"
        cy="91"
        rx="13"
        ry="23"
        fill="#F3F4F6"
        transform="rotate(8, 116, 91)"
      />

      {/* === DESK SURFACE (drawn OVER body bottom so arms rest ON desk) === */}
      <rect x="5" y="110" width="150" height="14" rx="3" fill="#92400E" />
      {/* Desk front edge detail */}
      <rect x="8" y="124" width="144" height="6" rx="0" fill="#78350F" />
      {/* Desk left leg */}
      <rect x="18" y="130" width="15" height="62" rx="3" fill="#78350F" />
      {/* Desk right leg */}
      <rect x="127" y="130" width="15" height="62" rx="3" fill="#78350F" />

      {/* === LEFT FOREARM / HAND on desk === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "100% 50%",
          animation: busy ? "none" : "spr-finger-tap 5s ease-in-out infinite 1s",
        }}
      >
        <rect x="18" y="108" width="52" height="11" rx="5" fill="#C87941" />
        {/* Hand */}
        <ellipse cx="68" cy="113.5" rx="9" ry="6.5" fill="#C87941" />
        {/* Fingers hint */}
        <ellipse cx="74" cy="112" rx="4" ry="3" fill="#B5703B" />
        <ellipse cx="77" cy="115" rx="4" ry="2.5" fill="#B5703B" />
      </g>

      {/* === RIGHT FOREARM / HAND — animated when writing === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "0% 50%",
          animation: busy ? "spr-write-arm 1.6s ease-in-out infinite" : "none",
        }}
      >
        <rect x="90" y="108" width="52" height="11" rx="5" fill="#C87941" />
        <ellipse cx="92" cy="113.5" rx="9" ry="6.5" fill="#C87941" />
        <ellipse cx="86" cy="112" rx="4" ry="3" fill="#B5703B" />
        <ellipse cx="83" cy="115" rx="4" ry="2.5" fill="#B5703B" />
        {/* Pen (visible only when busy) */}
        {busy && (
          <g transform="rotate(-28, 90, 112)">
            {/* Pen barrel */}
            <rect x="86" y="90" width="5" height="26" rx="2.5" fill="#1D4ED8" />
            {/* Pen clip */}
            <rect x="89.5" y="92" width="1.5" height="16" rx="0.5" fill="#1E40AF" />
            {/* Pen tip */}
            <polygon points="86,116 91,116 88.5,124" fill="#374151" />
            {/* Pen top cap */}
            <rect x="86" y="88" width="5" height="5" rx="2" fill="#2563EB" />
          </g>
        )}
      </g>

      {/* Paper on desk */}
      <rect x="58" y="102" width="60" height="14" rx="2" fill="#FFFBEB" stroke="#E5E7EB" strokeWidth="0.8" />
      {/* Ruled lines */}
      <line x1="64" y1="106" x2="114" y2="106" stroke="#D1D5DB" strokeWidth="0.8" />
      <line x1="64" y1="110" x2="114" y2="110" stroke="#D1D5DB" strokeWidth="0.8" />
      {/* Written lines when busy */}
      {busy && (
        <>
          <line x1="64" y1="106" x2="95" y2="106" stroke="#6366F1" strokeWidth="1.2" />
          <line x1="64" y1="110" x2="82" y2="110" stroke="#6366F1" strokeWidth="1.2" />
        </>
      )}

      {/* Monitor/tablet on desk (idle only — they've pushed it aside to write) */}
      {!busy && (
        <g>
          <rect x="94" y="78" width="42" height="30" rx="3" fill="#1F2937" stroke="#374151" strokeWidth="1" />
          <rect x="96" y="80" width="38" height="26" rx="2" fill="#0F172A" />
          {/* Screen glow content */}
          <rect x="98" y="82" width="34" height="3" rx="1" fill="#10B981" opacity="0.8" />
          <rect x="98" y="87" width="25" height="2" rx="1" fill="#6B7280" opacity="0.6" />
          <rect x="98" y="91" width="30" height="2" rx="1" fill="#6B7280" opacity="0.6" />
          <rect x="98" y="95" width="20" height="2" rx="1" fill="#6B7280" opacity="0.6" />
          {/* Monitor stand */}
          <rect x="112" y="108" width="6" height="6" rx="1" fill="#374151" />
          <rect x="108" y="113" width="14" height="3" rx="1" fill="#374151" />
        </g>
      )}

      {/* === NECK === */}
      <rect x="74" y="54" width="12" height="20" rx="5" fill="#C87941" />

      {/* === HEAD GROUP — animated to look around === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "50% 100%",
          animation: busy
            ? "spr-look-down 0.8s ease-in-out forwards"
            : "spr-look-around 10s ease-in-out infinite",
        }}
      >
        <SpringbokHead cx={80} cy={35} />
      </g>
    </g>
  );
}

// ─── Sleeping scene ─────────────────────────────────────────────────────────────
function SleepingScene() {
  return (
    <g>
      {/* === HOSPITAL BED HEADBOARD (top) === */}
      <rect x="8" y="5" width="144" height="28" rx="5" fill="#6B7280" />
      <rect x="12" y="8" width="136" height="22" rx="4" fill="#9CA3AF" />
      {/* Hospital cross */}
      <rect x="73" y="10" width="14" height="18" rx="2" fill="#DBEAFE" opacity="0.7" />
      <rect x="67" y="15" width="26" height="8" rx="2" fill="#DBEAFE" opacity="0.7" />

      {/* === BED SIDE RAILS === */}
      <rect x="8" y="33" width="12" height="118" rx="3" fill="#9CA3AF" />
      <rect x="140" y="33" width="12" height="118" rx="3" fill="#9CA3AF" />

      {/* === MATTRESS === */}
      <rect x="20" y="33" width="120" height="112" rx="4" fill="#F9FAFB" stroke="#E5E7EB" strokeWidth="1" />

      {/* === PILLOW === */}
      <ellipse cx="80" cy="57" rx="52" ry="19" fill="white" stroke="#E5E7EB" strokeWidth="1" />

      {/* === CHARACTER BODY (under blanket) — breathing animation === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "50% 0%",
          animation: "spr-snore 5s ease-in-out infinite",
        }}
      >
        {/* Blanket */}
        <rect x="22" y="95" width="116" height="46" rx="5" fill="#DBEAFE" stroke="#BFDBFE" strokeWidth="1" />
        {/* Blanket fold at top */}
        <rect x="22" y="95" width="116" height="14" rx="5" fill="#BFDBFE" />
        {/* Body bump visible under blanket */}
        <ellipse cx="80" cy="118" rx="40" ry="20" fill="#BFDBFE" opacity="0.4" />
        {/* Arm on top of blanket */}
        <rect x="35" y="100" width="50" height="13" rx="6" fill="#C87941" transform="rotate(-6, 60, 107)" />
        <ellipse cx="83" cy="104" rx="9" ry="7" fill="#C87941" />
      </g>

      {/* === FOOTBOARD (bottom) === */}
      <rect x="8" y="151" width="144" height="22" rx="5" fill="#6B7280" />
      <rect x="12" y="154" width="136" height="16" rx="4" fill="#9CA3AF" />

      {/* === BED LEGS === */}
      <rect x="20" y="173" width="12" height="24" rx="2" fill="#6B7280" />
      <rect x="128" y="173" width="12" height="24" rx="2" fill="#6B7280" />

      {/* === SLEEPING HEAD (face-up on pillow) === */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "50% 50%",
          animation: "spr-snore 5s ease-in-out infinite",
        }}
      >
        <SpringbokHead cx={80} cy={54} scale={0.88} eyesClosed />
      </g>

      {/* === ZZZ BUBBLES === */}
      <g style={{ animation: "spr-zzz 3.8s ease-out infinite" }}>
        <text
          x="106"
          y="50"
          fontSize="16"
          fill="#60A5FA"
          fontFamily="sans-serif"
          fontWeight="bold"
          opacity="0"
        >
          Z
        </text>
      </g>
      <g style={{ animation: "spr-zzz 3.8s ease-out 1.3s infinite" }}>
        <text
          x="113"
          y="42"
          fontSize="12"
          fill="#93C5FD"
          fontFamily="sans-serif"
          fontWeight="bold"
          opacity="0"
        >
          Z
        </text>
      </g>
      <g style={{ animation: "spr-zzz 3.8s ease-out 2.6s infinite" }}>
        <text
          x="119"
          y="35"
          fontSize="9"
          fill="#BFDBFE"
          fontFamily="sans-serif"
          fontWeight="bold"
          opacity="0"
        >
          Z
        </text>
      </g>
    </g>
  );
}

// ─── Main character component ──────────────────────────────────────────────────
export function DrSpringyCharacter({ scene }: { scene: CharacterScene }) {
  return (
    <svg
      viewBox="0 0 160 200"
      style={{ width: 130, height: 163, overflow: "visible", display: "block" }}
      aria-hidden
    >
      <defs>
        <style>{`
          /* Head look-around — gentle turns left/right */
          @keyframes spr-look-around {
            0%,  100% { transform: rotate(0deg); }
            15%        { transform: rotate(-9deg); }
            30%        { transform: rotate(-1deg); }
            55%        { transform: rotate(8deg); }
            70%        { transform: rotate(1deg); }
            88%        { transform: rotate(-5deg); }
          }

          /* Head tilts down when busy writing */
          @keyframes spr-look-down {
            0%   { transform: rotate(0deg); }
            100% { transform: rotate(14deg); }
          }

          /* Body breathing — subtle chest rise */
          @keyframes spr-breathe {
            0%, 100% { transform: scaleY(1); }
            50%       { transform: scaleY(1.038); }
          }

          /* Right arm writing motion — forward/back */
          @keyframes spr-write-arm {
            0%, 100% { transform: translateX(0px) rotate(0deg); }
            35%       { transform: translateX(11px) rotate(2deg); }
            65%       { transform: translateX(3px) rotate(-1deg); }
          }

          /* Left hand idle tap (very subtle) */
          @keyframes spr-finger-tap {
            0%, 80%, 100% { transform: translateY(0); }
            85%            { transform: translateY(-2px); }
            90%            { transform: translateY(0); }
            95%            { transform: translateY(-1.5px); }
          }

          /* Sleeping chest rise-fall */
          @keyframes spr-snore {
            0%, 100% { transform: translateY(0px); }
            50%       { transform: translateY(-4px); }
          }

          /* ZZZ float upward */
          @keyframes spr-zzz {
            0%   { transform: translate(0, 0) scale(0.6); opacity: 0; }
            12%  { opacity: 1; }
            88%  { opacity: 0.5; }
            100% { transform: translate(18px, -48px) scale(1.4); opacity: 0; }
          }
        `}</style>
      </defs>

      {scene === "sleeping" ? (
        <SleepingScene />
      ) : (
        <DeskScene busy={scene === "desk_busy"} />
      )}
    </svg>
  );
}
