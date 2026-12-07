import { BASE } from './navigation';
import { NextRequest } from './server';
import * as options from '@/app/api/workspace-options/route';
import * as cmdb from '@/app/api/assets/cmdb-details/route';
import * as personas from '@/app/api/settings/personas/route';
import * as endpoints from '@/app/api/discovery-coverage/endpoints/export/route';
import * as software from '@/app/api/discovery-coverage/installed-software/export/route';
import * as vulnerabilities from '@/app/api/discovery-coverage/security-vulnerabilities/export/route';
import * as shadow from '@/app/api/discovery-coverage/shadow-it/export/route';
import * as endpointReport from '@/app/api/governance/end-point-insights/report/route';
import * as vulnerabilityReport from '@/app/api/governance/security-vulnerability-insights/report/route';
import * as softwareReport from '@/app/api/discovery/installed-software-insights/report/route';
import * as serviceScope from '@/app/api/workspace-service-scope/route';
import * as compliance from '@/app/api/discovery-coverage/compliance/export/route';
import * as toolAssets from '@/app/api/discovery-coverage/tool-assets/route';
import * as findings from '@/app/api/findings/export/route';
import * as findingAssets from '@/app/api/findings/asset-details/route';
import * as tasking from '@/app/api/tasking-report/route';
import * as networkRemediation from '@/app/api/networks/remediation-report/route';
import * as systemRemediation from '@/app/api/systems/remediation-report/route';

const routes: Record<string, any> = {
  '/api/workspace-options': options, '/api/assets/cmdb-details': cmdb, '/api/settings/personas': personas,
  '/api/workspace-service-scope': serviceScope,
  '/api/discovery-coverage/compliance/export': compliance,
  '/api/discovery-coverage/tool-assets': toolAssets,
  '/api/findings/export': findings,
  '/api/findings/asset-details': findingAssets,
  '/api/tasking-report': tasking,
  '/api/networks/remediation-report': networkRemediation,
  '/api/systems/remediation-report': systemRemediation,
  '/api/discovery-coverage/endpoints/export': endpoints,
  '/api/discovery-coverage/installed-software/export': software,
  '/api/discovery-coverage/security-vulnerabilities/export': vulnerabilities,
  '/api/discovery-coverage/shadow-it/export': shadow,
  '/api/governance/end-point-insights/report': endpointReport,
  '/api/governance/security-vulnerability-insights/report': vulnerabilityReport,
  '/api/discovery/installed-software-insights/report': softwareReport
};
export function installLocalApi() {
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), BASE);
    if (url.origin !== BASE) throw Error('The practice app uses bundled data only.');
    const request = new NextRequest(url.href, input instanceof Request ? input : init);
    request.signal.throwIfAborted();
    const handler = routes[url.pathname]?.[request.method];
    if (!handler) return Response.json({ error: 'Unknown practice operation.' }, { status: 404 });
    const response = await handler(request);
    request.signal.throwIfAborted();
    return response;
  };
}
