export interface OrgInfo {
  alias: string;
  username: string;
  orgId: string;
  instanceUrl: string;
  isScratchOrg?: boolean;
  isSandbox?: boolean;
  isDefaultUsername?: boolean;
  isDefaultDevHubUsername?: boolean;
  expirationDate?: string;
}

export interface OrgListResult {
  nonScratchOrgs: RawOrgEntry[];
  scratchOrgs: RawOrgEntry[];
  sandboxes: RawOrgEntry[];
  other: RawOrgEntry[];
}

export interface RawOrgEntry {
  alias?: string;
  username: string;
  orgId: string;
  instanceUrl: string;
  isScratchOrg?: boolean;
  isSandbox?: boolean;
  isDefaultUsername?: boolean;
  isDefaultDevHubUsername?: boolean;
  expirationDate?: string;
  connectedStatus?: string;
}
