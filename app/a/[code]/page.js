import { store, expireAppeals, appealView } from "../../../lib/platform.mjs";
import QrCode from "../../QrCode";

export const dynamic = "force-dynamic";

const PUBLIC = {
  pending_verification: ["En vérification humaine", "amber", "Ne partagez pas encore cet appel. Un coordinateur 9atra est en train de confirmer le besoin auprès de l'hôpital."],
  mobilising: ["Appel actif et vérifié", "red", "Besoin confirmé par un humain. Si vous êtes compatible et proche, répondez au coordinateur, ne transférez pas à tout le monde."],
  covered: ["Besoin couvert", "green", "Merci. Les unités recherchées sont confirmées, ne partagez plus cet appel."],
  closed: ["Appel clôturé", "", "Merci. Cet appel est terminé, les partages s'arrêtent ici."],
  expired: ["Appel expiré", "", "Le délai de cet appel est dépassé. Ne partagez plus ce message."],
  rejected: ["Appel rejeté", "", "Cet appel n'a pas été vérifié et a été rejeté. Ne le partagez pas."],
};

export async function generateMetadata({ params }) {
  const { code } = await params;
  return { title: `9atra, appel ${code}, statut en direct` };
}

export default async function PublicAppeal({ params }) {
  const { code } = await params;
  const s = store();
  expireAppeals(s);
  const found = s.appeals.find((a) => a.code.toLowerCase() === String(code).toLowerCase());
  if (!found) {
    return (
      <main className="publicShell">
        <div className="publicCard">
          <span className="syntheticBadge">Données synthétiques, démo</span>
          <h1>Appel {code} introuvable</h1>
          <p className="lede">Ce code ne correspond à aucun appel 9atra. Ne partagez pas de message sans lien vérifiable.</p>
          <p><a href="/">Retour à la plateforme 9atra</a></p>
        </div>
      </main>
    );
  }
  const a = appealView(s, found);
  const [label, cls, message] = PUBLIC[a.status];
  const expiry = new Date(a.expiresAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <main className="publicShell">
      <div className="publicCard">
        <div className="publicHead">
          <div className="brand">
            <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
            <div><b>9atra</b><span>Statut public de l'appel</span></div>
          </div>
          <span className="syntheticBadge">Données synthétiques, démo FORWARD</span>
        </div>
        <div className="publicType">
          <b>{a.bloodType}</b>
          <div>
            <span className={`pill ${cls}`}>{label}</span>
            <h1>{a.hospital}, {a.city}</h1>
            <p className="lede">{a.service}. Code <span className="code">{a.code}</span>, délai jusqu'au {expiry}.</p>
          </div>
        </div>
        <p className="publicMessage">{message}</p>
        <p className="sub" dir="rtl" lang="ar">{a.status === "mobilising" ? "نداء مؤكد من منسق إنسان. إذا كنت متوافقا وقريبا، جاوب المنسق، ما تنشرش النداء عند الجميع." : a.status === "pending_verification" ? "ما تنشرش هاد النداء دابا، المنسق كيتحقق من الحاجة عند المستشفى." : "شكرا، هاد النداء سالا. ما تبقاش تنشرو."}</p>
        <div className="units">
          {Array.from({ length: a.unitsNeeded }).map((_, i) => <span key={i} className={`drop ${i < a.funnel.donated ? "full" : ""}`} />)}
          <span>{a.confirmed}/{a.unitsNeeded} unités confirmées, {a.funnel.donated} déjà donnée{a.funnel.donated > 1 ? "s" : ""}</span>
        </div>
        <dl className="funnel">
          <div><dt>Alertés</dt><dd>{a.funnel.alerted}</dd></div>
          <div><dt>Accepté</dt><dd>{a.funnel.accepted}</dd></div>
          <div><dt>Arrivés</dt><dd>{a.funnel.arrived}</dd></div>
          <div><dt>Donnés</dt><dd>{a.funnel.donated}</dd></div>
        </dl>
        {a.verification ? (
          <p className="sub">Vérifié par {a.verification.by} le {new Date(a.verification.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, {a.verification.method.toLowerCase()}.</p>
        ) : (
          <p className="sub">Pas encore vérifié par un humain. Aucune alerte n'est partie pour cet appel.</p>
        )}
        <p className="sub">Cette page est le lien à partager, jamais le message transféré d'origine: elle montre toujours le statut réel, couvert ou expiré compris.</p>
        <QrCode path={a.publicPath} label="QR du statut en direct, à afficher ou imprimer" />
        <p><a href="/">Ouvrir la plateforme 9atra</a></p>
      </div>
    </main>
  );
}
