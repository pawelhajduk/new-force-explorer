export interface SObjectListResult {
  sobjects: string[];
}

export interface SObjectDescribeResult {
  name: string;
  label: string;
  labelPlural: string;
  keyPrefix?: string;
  custom: boolean;
  queryable: boolean;
  createable: boolean;
  updateable: boolean;
  deletable: boolean;
  fields: FieldDescribe[];
  childRelationships: ChildRelationship[];
}

export interface FieldDescribe {
  name: string;
  label: string;
  type: string;
  length?: number;
  precision?: number;
  scale?: number;
  nillable: boolean;
  custom: boolean;
  unique: boolean;
  externalId?: boolean;
  referenceTo?: string[];
  relationshipName?: string;
  picklistValues?: PicklistEntry[];
}

export interface ChildRelationship {
  childSObject: string;
  field: string;
  relationshipName?: string;
  cascadeDelete: boolean;
}

export interface PicklistEntry {
  label: string;
  value: string;
  active: boolean;
  defaultValue: boolean;
}
