import type { ReactNode } from 'react';
import { isDocumentSourcePath } from '@/lib/documents/protocol';
import type { WorkspaceSearchParams } from '@/lib/workspace-navigation';
import { MissingPage, redirect } from './navigation';
import Home from '@/app/page';
import CyberCop from '@/app/cyber-cop/page';
import DiscoveryCoverage from '@/app/discovery-coverage/page';
import DocumentsGenerate from '@/app/documents/generate/page';
import Findings from '@/app/findings/page';
import GovernanceDiscoveryComplianceInsights from '@/app/governance/discovery-compliance-insights/page';
import GovernanceDiscoveryInsights from '@/app/governance/discovery-insights/page';
import GovernanceEndPointInsights from '@/app/governance/end-point-insights/page';
import GovernanceInsights from '@/app/governance/insights/page';
import GovernanceInstalledSoftwareInsights from '@/app/governance/installed-software-insights/page';
import GovernanceModellingInsights from '@/app/governance/modelling-insights/page';
import GovernanceOverview from '@/app/governance/overview/page';
import GovernanceSecurityVulnerabilityInsights from '@/app/governance/security-vulnerability-insights/page';
import GovernanceTrends from '@/app/governance/trends/page';
import IctSystemRiskProfile from '@/app/ict-system-risk-profile/page';
import Login from '@/app/login/page';
import Measures from '@/app/measures/page';
import MeasuresTrends from '@/app/measures/trends/page';
import NetworkRiskProfile from '@/app/network-risk-profile/page';
import Networks from '@/app/networks/page';
import NetworksNetworkId from '@/app/networks/[networkId]/page';
import Report from '@/app/report/page';
import Settings from '@/app/settings/page';
import Systems from '@/app/systems/page';
import SystemsSystemId from '@/app/systems/[systemId]/page';

type Page = (props: { searchParams: WorkspaceSearchParams }) => ReactNode | Promise<ReactNode> | void;
const pages: Record<string, Page> = {
  '/': Home,
  '/cyber-cop': CyberCop,
  '/discovery-coverage': DiscoveryCoverage,
  '/documents/generate': DocumentsGenerate,
  '/findings': Findings,
  '/governance/discovery-compliance-insights': GovernanceDiscoveryComplianceInsights,
  '/governance/discovery-insights': GovernanceDiscoveryInsights,
  '/governance/end-point-insights': GovernanceEndPointInsights,
  '/governance/insights': GovernanceInsights,
  '/governance/installed-software-insights': GovernanceInstalledSoftwareInsights,
  '/governance/modelling-insights': GovernanceModellingInsights,
  '/governance/overview': GovernanceOverview,
  '/governance/security-vulnerability-insights': GovernanceSecurityVulnerabilityInsights,
  '/governance/trends': GovernanceTrends,
  '/ict-system-risk-profile': IctSystemRiskProfile,
  '/login': Login,
  '/measures': Measures,
  '/measures/trends': MeasuresTrends,
  '/network-risk-profile': NetworkRiskProfile,
  '/networks': Networks,
  '/report': Report,
  '/settings': Settings,
  '/systems': Systems,
};

export async function resolvePracticePage(url: URL, searchParams: WorkspaceSearchParams) {
  try {
    const page = pages[url.pathname.replace(/\/$/, '') || '/'];
    if (page) return await page({ searchParams });
    const match = /^\/(networks|systems)\/([^/]+)\/?$/.exec(url.pathname);
    if (match) {
      const id = decodeURIComponent(match[2]);
      return match[1] === 'networks'
        ? NetworksNetworkId({ params: { networkId: id }, searchParams })
        : SystemsSystemId({ params: { systemId: id }, searchParams });
    }
    if (isDocumentSourcePath(url.pathname + url.search)) {
      const response = await fetch(url.href, { headers: { Accept: 'text/html' } });
      const destination = response.headers.get('Location');
      if (destination) return redirect(destination);
    }
  } catch (error) {
    if (!(error instanceof MissingPage)) throw error;
  }
  return <section className="panel p-6"><h1 className="text-2xl font-semibold">404</h1><p>This page could not be found.</p></section>;
}
