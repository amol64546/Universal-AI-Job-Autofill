import { AshbyAdapter } from './ashby-adapter';
import { ATSAdapter } from './base-adapter';
import { GenericAdapter } from './generic-adapter';
import { GreenhouseAdapter } from './greenhouse-adapter';
import { ICIMSAdapter } from './icims-adapter';
import { IndeedAdapter } from './indeed-adapter';
import { LeverAdapter } from './lever-adapter';
import { LinkedInAdapter } from './linkedin-adapter';
import { SmartRecruitersAdapter } from './smartrecruiters-adapter';
import { WorkdayAdapter } from './workday-adapter';

const ADAPTERS: ATSAdapter[] = [
  new GreenhouseAdapter(),
  new LeverAdapter(),
  new AshbyAdapter(),
  new WorkdayAdapter(),
  new SmartRecruitersAdapter(),
  new ICIMSAdapter(),
  new LinkedInAdapter(),
  new IndeedAdapter(),
  new GenericAdapter(),
];

export function resolveATSAdapter(hostname: string, doc: Document = document): ATSAdapter {
  for (const adapter of ADAPTERS) {
    if (adapter.detect(hostname.toLowerCase(), doc)) {
      return adapter;
    }
  }
  return new GenericAdapter();
}
