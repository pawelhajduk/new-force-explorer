export class SfCommandBuilder {
  private readonly args: string[] = [];

  withArg(arg: string): this {
    this.args.push(arg);
    return this;
  }

  withFlag(name: string, value: string): this {
    this.args.push(name, value);
    return this;
  }

  withJson(): this {
    this.args.push('--json');
    return this;
  }

  withTargetOrg(alias: string): this {
    return this.withFlag('--target-org', alias);
  }

  build(): string[] {
    return [...this.args];
  }
}
