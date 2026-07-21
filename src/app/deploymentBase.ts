interface DeploymentBaseOptions {
  customDomain: string | null;
  githubActions: boolean;
  repositoryName: string | undefined;
}

export function resolveDeploymentBase({
  customDomain,
  githubActions,
  repositoryName,
}: DeploymentBaseOptions): string {
  if (customDomain || !githubActions || !repositoryName) return "/";
  return repositoryName.endsWith(".github.io") ? "/" : `/${repositoryName}/`;
}
