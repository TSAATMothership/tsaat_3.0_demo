import styles from "./discovery-compliance-hero-art.module.css";

const sources = ["radar", "inventory", "console"] as const;
const evidence = ["observed", "verified", "unrecorded", "matched"] as const;

export function DiscoveryComplianceHeroArt() {
  return <div className={styles.scene} role="img" data-insight-art="discovery-compliance"
    aria-label="Conceptual illustration of discovery tools sending signals to an evidence console. Two paths carry detections and one broken path indicates missing evidence.">
    <div className={styles.composition} aria-hidden="true">
      <div className={styles.grid} />
      <div className={styles.orbit} />
      <div className={styles.routes}>
        {sources.map(source => <div className={styles.route} key={source} data-source={source}><i /></div>)}
      </div>
      <div className={styles.sources}>
        {sources.map(source => <div className={styles.source} key={source} data-source={source}>
          <span className={styles.sourceIcon} /><span className={styles.sourceLight} />
        </div>)}
      </div>
      <div className={styles.evidenceStack}>
        <div className={styles.backSheet} />
        <div className={styles.middleSheet} />
        <div className={styles.evidenceCard}>
          <div className={styles.cardHeader}><i /><i /><i /><span /></div>
          <div className={styles.evidenceRows}>
            {evidence.map(state => <div className={styles.evidenceRow} data-evidence={state} key={state}>
              <span className={styles.recordIcon} />
              <span className={styles.recordLines}><i /><i /></span>
              <span className={styles.result} />
            </div>)}
            <span className={styles.scan} />
          </div>
        </div>
      </div>
      <div className={styles.callout} data-result="detected"><span /><i /><i /></div>
      <div className={styles.callout} data-result="missing"><span /><i /><i /></div>
    </div>
  </div>;
}
