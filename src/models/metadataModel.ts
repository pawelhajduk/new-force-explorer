export interface MetadataDescribeResult {
  metadataObjects: MetadataType[];
  organizationNamespace: string;
  partialSaveAllowed: boolean;
  testRequired: boolean;
}

export interface MetadataType {
  directoryName: string;
  inFolder: boolean;
  metaFile: boolean;
  suffix?: string;
  xmlName: string;
  childXmlNames?: string[];
}

export interface MetadataComponent {
  fullName: string;
  fileName?: string;
  type: string;
  lastModifiedDate?: string;
  lastModifiedByName?: string;
  namespacePrefix?: string;
}

export interface MetadataListResult {
  result?: MetadataComponent | MetadataComponent[];
}
