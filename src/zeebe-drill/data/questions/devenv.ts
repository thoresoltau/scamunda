import type { Question } from '../../types';

export const DEVENV_QUESTIONS: Question[] = [
  {
    id: 'devenv-01',
    domain: 'devenv',
    topic: 'Camunda 8 Run (c8run) Prerequisites & Scope',
    difficulty: 'hard',
    prompt:
      'You want to spin up a lightweight local Camunda 8.8 development environment using **Camunda 8 Run (`c8run`)**. Which statement accurately describes Camunda 8 Run’s runtime requirements and intended usage?',
    options: [
      {
        label: 'A',
        text: 'It is strictly for **local development and testing** (NOT production), bundles Zeebe, Operate, Tasklist, Identity, Connectors, and Elasticsearch out-of-the-box, and requires **OpenJDK 21–23** when it runs as a Java application (the Docker Compose option needs Docker instead).',
        rationale:
          'Correct! Camunda 8 Run is the zero-friction local dev distribution—bundling the full stack for quick local iteration—and requires OpenJDK 21–23 as a Java application. It is NOT supported for production deployments.',
      },
      {
        label: 'B',
        text: 'It is Camunda’s recommended production runtime for Self-Managed clusters when you want to avoid Kubernetes.',
        rationale:
          'Wrong! Camunda explicitly states Camunda 8 Run is strictly for **local development and testing**. Production Self-Managed deployments should preferably use **Kubernetes + Helm charts**.',
      },
      {
        label: 'C',
        text: 'It runs only the Zeebe broker without Operate, Tasklist, or Connectors—you must install those separately.',
        rationale:
          'Wrong. Camunda 8 Run ships pre-bundled with Zeebe, Operate, Tasklist, Identity, Connectors, and Elasticsearch out-of-the-box.',
      },
      {
        label: 'D',
        text: 'It requires Java 11 or Java 17 and fails to start on OpenJDK 21.',
        rationale:
          'Wrong. Camunda 8.8 / Camunda 8 Run targets OpenJDK 21–23.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Camunda 8 Run is production-ready or forgetting it bundles the full dev stack and needs OpenJDK 21–23.',
      reality: 'Camunda 8 Run = local dev/testing ONLY (bundles Zeebe, Operate, Tasklist, Identity, Connectors, ES; OpenJDK 21–23 as a Java application, Docker for the Docker Compose option). Production Self-Managed = Kubernetes + Helm recommended. Source: https://docs.camunda.io/docs/8.8/self-managed/quickstart/developer-quickstart/c8run/',
    },
  },
  {
    id: 'devenv-02',
    domain: 'devenv',
    topic: 'Camunda 8 Deployment Options Matrix',
    difficulty: 'hard',
    prompt:
      'Your architecture review board asks for Camunda’s official deployment recommendations across three environments: (1) lowest operational overhead in production, (2) Self-Managed production, and (3) local developer laptop. Which mapping is officially recommended?',
    options: [
      {
        label: 'A',
        text: '(1) **Camunda 8 SaaS** (recommended overall), (2) **Self-Managed on Kubernetes with Helm charts**, (3) **Camunda 8 Run** or **Docker Compose**.',
        rationale:
          'Correct! Straight from the Camunda 8.8 architecture & blueprint docs: SaaS is the recommended default; for Self-Managed production, Kubernetes with the official Helm charts is recommended (a manual JAR installation is possible too); local dev uses Camunda 8 Run or Docker Compose.',
      },
      {
        label: 'B',
        text: '(1) Docker Compose on a single VM, (2) Camunda 8 Run, (3) Camunda 8 SaaS.',
        rationale:
          'Wrong—neither Docker Compose nor Camunda 8 Run is intended for production.',
      },
      {
        label: 'C',
        text: '(1) Self-Managed Docker Compose, (2) Kubernetes with Helm, (3) Embedded Zeebe inside Spring Boot.',
        rationale:
          'Wrong. Zeebe cannot be embedded inside a production Spring Boot app (unlike Camunda 7), and Docker Compose is for local dev, not production.',
      },
      {
        label: 'D',
        text: '(1) Camunda 8 SaaS, (2) Camunda 8 Run with 3 nodes, (3) Kubernetes + Helm.',
        rationale:
          'Wrong. Camunda 8 Run is single-node local dev only—never a multi-node production cluster.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Recommending Docker Compose or Camunda 8 Run for production, or trying to embed Zeebe in a Spring Boot app like C7.',
      reality: 'Recommended overall = Camunda 8 SaaS. Self-Managed Prod = Kubernetes + Helm (recommended, not mandatory). Local Dev = Camunda 8 Run or Docker Compose. Source: https://docs.camunda.io/docs/8.8/self-managed/about-self-managed/',
    },
  },
  {
    id: 'devenv-03',
    domain: 'devenv',
    topic: 'Orchestration Cluster Single Deployable Artifact',
    difficulty: 'hard',
    prompt:
      'In Camunda 8.8’s unified **Orchestration Cluster** architecture, which components are integrated into the Orchestration Cluster application as a **single deployable artifact**?',
    options: [
      {
        label: 'A',
        text: '**Zeebe, Operate, Tasklist, and Identity** (exposing unified Orchestration Cluster APIs as one core unit).',
        rationale:
          'Correct! Camunda 8.8 consolidates Zeebe, Operate, Tasklist, and Identity into the unified Orchestration Cluster deployable artifact, dramatically simplifying local and Self-Managed ops.',
      },
      {
        label: 'B',
        text: 'Zeebe, Elasticsearch, Keycloak, and Web Modeler.',
        rationale:
          'Wrong. Secondary storage (Elasticsearch/OpenSearch), external OIDC IdPs, and Web Modeler remain separate components.',
      },
      {
        label: 'C',
        text: 'Only Zeebe Broker and Zeebe Gateway; Operate and Tasklist are always completely separate JARs.',
        rationale:
          'Wrong—that was the pre-8.8 fragmented architecture before the unified Orchestration Cluster.',
      },
      {
        label: 'D',
        text: 'Optimize, Web Modeler, and Camunda Marketplace.',
        rationale:
          'Wrong. Those are separate management/analytics/design components outside the Orchestration Cluster core.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Assuming Zeebe, Operate, and Tasklist are still always separately deployed services in Camunda 8.8.',
      reality: 'In Camunda 8.8, Zeebe, Operate, Tasklist, and Identity are unified into the Orchestration Cluster as a single deployable artifact with unified REST APIs. Source: https://docs.camunda.io/docs/8.8/reference/supported-environments/',
    },
  },
  {
    id: 'devenv-04',
    domain: 'devenv',
    topic: 'Connecting Desktop Modeler & Clients With Client Credentials',
    difficulty: 'hard',
    prompt:
      'You created a Development cluster in Camunda 8 SaaS and want to deploy diagrams from **Desktop Modeler** and start instances from a local Java/TypeScript Job Worker. What must you configure first?',
    options: [
      {
        label: 'A',
        text: 'Create an **API Client** in Camunda Console (selecting the required scopes such as Zeebe / Orchestration Cluster) to obtain `Client ID`, `Client Secret`, `Cluster ID`, and `Region` (or download the connection env file) and configure both Desktop Modeler and your SDK client with those credentials.',
        rationale:
          'Correct! Both Desktop Modeler and official Camunda SDK clients authenticate against SaaS clusters via OAuth 2.0 Client Credentials generated in Console.',
      },
      {
        label: 'B',
        text: 'Log Desktop Modeler in with your personal Camunda SaaS email/password—API client credentials are only for Self-Managed.',
        rationale:
          'Wrong. Desktop Modeler connects to SaaS clusters via OAuth2 **Client Credentials** (or Self-Managed endpoint/auth config), not your browser login password.',
      },
      {
        label: 'C',
        text: 'Disable authentication in SaaS Console while developing locally.',
        rationale:
          'Wrong. Camunda 8 SaaS clusters always enforce OAuth 2.0 authentication.',
      },
      {
        label: 'D',
        text: 'Desktop Modeler cannot deploy directly to Camunda 8 SaaS—you must upload `.bpmn` files manually to Web Modeler.',
        rationale:
          'Wrong. Desktop Modeler deploys directly to both Camunda 8 SaaS (via Cluster ID + Client ID/Secret) and local Self-Managed / Camunda 8 Run clusters.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Thinking Desktop Modeler uses browser login or cannot deploy directly to SaaS clusters.',
      reality: 'Create an API Client in Console with appropriate scopes and configure Desktop Modeler & SDK clients with Client ID, Client Secret, Cluster ID, and Region.',
    },
  },
  {
    id: 'devenv-05',
    domain: 'devenv',
    topic: 'Docker Compose vs Camunda 8 Run Local Dev Trade-offs',
    difficulty: 'hard',
    prompt:
      'When setting up a local Camunda 8.8 developer environment, why might a team choose **Docker Compose** over the standalone **Camunda 8 Run** script?',
    options: [
      {
        label: 'A',
        text: 'Docker Compose lets you run the full containerized stack (including secondary storage, optional OIDC/Keycloak, and custom Connector Runtime containers) reproducibly alongside your own local microservices and databases in one `docker-compose.yaml`—still strictly for local dev/testing, not production.',
        rationale:
          'Correct! Both `c8run` and Docker Compose are official local dev quickstarts (and both are non-production). `c8run` is fastest for minimal single-command startup, while Docker Compose shines when orchestrating custom sidecars, Connector Runtimes, and local microservice dependencies together.',
      },
      {
        label: 'B',
        text: 'Because Docker Compose is officially supported for multi-region HA production clusters.',
        rationale:
          'Wrong. The provided Docker Compose files are intended only for quick start, development and testing. For production, Camunda recommends Kubernetes with Helm.',
      },
      {
        label: 'C',
        text: 'Because Camunda 8 Run does not include Operate or Tasklist.',
        rationale:
          'Wrong. Camunda 8 Run includes Zeebe, Operate, Tasklist, Identity, Connectors, and Elasticsearch.',
      },
      {
        label: 'D',
        text: 'Because Camunda 8 Run only runs on Linux servers and does not work on macOS or Windows.',
        rationale:
          'Wrong. Camunda 8 Run is specifically designed for local developer laptops across macOS, Linux, and Windows.',
      },
    ],
    correctIndex: 0,
    trapSummary: {
      trap: 'Confusing when to use Camunda 8 Run vs Docker Compose vs Kubernetes + Helm.',
      reality: 'c8run = fastest local single-command dev bundle; Docker Compose = containerized multi-service local dev stack; Kubernetes + Helm = recommended for Self-Managed production. Source: https://docs.camunda.io/docs/8.8/self-managed/deployment/docker/',
    },
  },
];
