import styles from "./modelling-hero-art.module.css";

export function ModellingHeroArt() {
  return <div className={styles.scene} role="img"
    aria-label="An illustrated managed network branches to ICT systems and endpoint CIs, with one endpoint separated by a missing link.">
    <div className={styles.grid} aria-hidden="true" />
    <div className={styles.floor} aria-hidden="true" />
    <div className={styles.frame} aria-hidden="true" />
    <div className={styles.relationships} aria-hidden="true">
      <i className={styles.trunk} />
      <i className={styles.networkRail} />
      <i className={styles.westDrop} />
      <i className={styles.eastDrop} />
      <i className={styles.westStem} />
      <i className={styles.eastStem} />
      <i className={styles.westRail} />
      <i className={styles.eastRail} />
      <i className={styles.firstDrop} />
      <i className={styles.secondDrop} />
      <i className={styles.thirdDrop} />
      <i className={styles.unlinkedRail} />
      <i className={styles.unlinkedDrop} />
      <i className={styles.gapMarker} />
    </div>
    <div className={`${styles.node} ${styles.network}`} aria-hidden="true">
      <div className={styles.networkFace}>
        <span className={styles.networkPorts}><i /><i /><i /><i /></span>
        <span className={styles.networkSignal}><i /><i /><i /></span>
      </div>
    </div>
    <div className={`${styles.node} ${styles.system} ${styles.westSystem}`} aria-hidden="true">
      <div className={styles.systemRacks}><i /><i /><i /></div>
      <div className={styles.systemTrace}><i /><i /><i /></div>
    </div>
    <div className={`${styles.node} ${styles.system} ${styles.eastSystem}`} aria-hidden="true">
      <div className={styles.systemRacks}><i /><i /><i /></div>
      <div className={styles.systemTrace}><i /><i /><i /></div>
    </div>
    <div className={`${styles.node} ${styles.endpoint} ${styles.firstEndpoint}`} aria-hidden="true">
      <span className={styles.monitor} /><span className={styles.endpointTicks}><i /><i /></span>
    </div>
    <div className={`${styles.node} ${styles.endpoint} ${styles.secondEndpoint}`} aria-hidden="true">
      <span className={styles.tower} /><span className={styles.endpointTicks}><i /><i /></span>
    </div>
    <div className={`${styles.node} ${styles.endpoint} ${styles.thirdEndpoint}`} aria-hidden="true">
      <span className={styles.monitor} /><span className={styles.endpointTicks}><i /><i /></span>
    </div>
    <div className={`${styles.node} ${styles.endpoint} ${styles.unlinkedEndpoint}`} aria-hidden="true">
      <span className={styles.monitor} /><span className={styles.endpointTicks}><i /><i /></span>
    </div>
  </div>;
}
