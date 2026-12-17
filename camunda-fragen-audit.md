# Audit der Camunda-Fragen gegen Camunda 8.8

Stand: 16.12.2026. **Alle 73 Items sind korrigiert** (18 falsche, 55 ungenaue). Die Funde unten beschreiben den Stand vor der Korrektur, die Buchstaben der Antworten beziehen sich auf die alten Fragen. Eine zweite Runde hat zwölf weitere Änderungen gebracht (eigener Abschnitt unten, in den Zahlen hier nicht enthalten).

**73 von 445 Items haben einen Fehler. Bei 18 davon ist die Lösung oder der Kern der Frage falsch, 55 sind ungenau.**

| Trainer | Items | Falsch | Ungenau |
|---|---|---|---|
| c8-trainer (gleicher Inhalt in `tso-camundankbar` und `tso-camundankbar-2`) | 237 | 2 | 12 |
| zeebe-drill (nur `tso-camundankbar-2`) | 208 | 16 | 43 |

## Methode

- Antigravity hat 356 Items geprüft, Claude die restlichen 89.
- Die 45 Funde von Antigravity wurden gegengeprüft, 28 Funde sind neu.
- Grundlage: Doku 8.8, dazu für viele Punkte eine echte Engine (`camunda/camunda:8.8.50`) und der Quellcode von form-js 1.16.0 und den Connectors (8.8).

Beleg-Spalte: **Live** = auf der Engine getestet, **Doku** = in der 8.8-Doku gelesen, **Quelle** = im Quellcode gelesen.

## Falsch (18)

| ID | Richtig ist | Beleg |
|---|---|---|
| `fix-default-nested` (c8) | `get or else` ist eine Camunda Extension und geht in Forms (feelin) nicht. Besser `if customer.name != null then customer.name else "unknown"`. | Doku |
| `sdk-bind-variables` (c8) | Secrets werden bei jedem Variablenzugriff über den Connector-Kontext ersetzt, nicht nur bei `bindVariables`. | Doku |
| `dmn-04` | Ohne Treffer kommt bei jeder Hit Policy `null`, auch bei COLLECT (nicht `[]`) und COLLECT COUNT (nicht `0`). | Live |
| `dmn-11` | Wie `dmn-04`. Richtige Antwort ist C, nicht B. | Live |
| `dmn-02` | PRIORITY steht nicht in der Liste der unterstützten Hit Policies. Die Engine führt es undokumentiert trotzdem aus. | Doku, Live |
| `bpmn-24` | Bedingte Flows direkt an einem Task lehnt das Deployment ab. Richtige Antwort ist C. | Live |
| `boss-12` | Wie `bpmn-24`. Richtige Antwort ist C. | Live |
| `trap-ebg-service` | Auch der Receive Task ist hinter einem Event-Based Gateway ungültig. Es gibt zwei Schuldige. | Live |
| `boss-06` | `throwError`-Variablen bleiben lokal am Error Event. Nach oben kommen sie nur per Output-Mapping. | Live, Doku |
| `ext-27` | Wie `boss-06`. Kein automatisches Hochreichen in den Parent. | Doku, Live nur über `boss-06` |
| `bpmn-05` | Mit Output-Mapping kommen nur die gemappten Variablen an, auch bei `propagateAllChildVariables=true`. | Live |
| `bpmn-16` | Nach dem Abbruch des Subprozesses läuft keine Kompensation. | Live |
| `bpmn-23` | Gleicher, nicht leerer Correlation Key startet keine zweite Instanz, solange die erste läuft. | Live |
| `ops-05` | Das Input-Mapping `=customer.email` erzeugt bei fehlendem `customer` keinen Incident, sondern `null`. | Live |
| `conn-12` | Der Backoff muss `@"PT2M"` sein, kein String. | Quelle |
| `ext-26` | `requestTimeout = 0` nutzt den Gateway-Default (10 s). Erst ein Wert unter 0 schaltet Long Polling ab. | Doku |
| `bp-conn-02` | `camunda.secrets.X` gibt es in 8.8 nicht, nur `{{secrets.X}}`. | Doku |
| `form-04` | Option B ist auch richtig, Text View nimmt auch Expressions. | Doku, Quelle |

## Ungenau (55)

### Falscher Fehlername

- `ext-10`, `ext-23`, `bpmn-19`, `trap-xor-null-incident`, `boss-02`, `boss-17`, `feel-fix-01`: `null` als Gateway-Bedingung ergibt `EXTRACT_VALUE_ERROR`. `CONDITION_ERROR` kommt nur, wenn alle Bedingungen `false` sind und ein Default Flow fehlt.
- `boss-17` behauptet zusätzlich `0` für COLLECT COUNT ohne Treffer, richtig ist `null`.
- `boss-07`: Erschöpfter Execution Listener ergibt `EXECUTION_LISTENER_NO_RETRIES`, nicht `JOB_NO_RETRIES`.

### Falsche Version

- `bp-cfg-02`, `bp-ext-03`, `bp-ops-03`: „Camunda Hub“ und „Test Mode“ gibt es in 8.8 nicht.
- `bp-ops-04`, `ext-07`, `ext-08`, `ops-08`, `ops-19`: „Milestones“ heißen in 8.8 „Versions“.
- `ext-02`, `ext-25`, `devenv-03`: RDBMS ist in 8.8 kein unterstützter Sekundärspeicher. `devenv-03` nennt außerdem „Admin“ statt „Identity“, `ext-25` spricht von Listener-Webhooks, es sind Job Worker.
- `ext-14`: Das Embedded Gateway ist seit 8.8 Standard.

### BPMN und DMN

- `bpmn-07`: Receive Task ist nach einem Event-Based Gateway nicht erlaubt.
- `bpmn-11`: Die Ergebnisliste ist mit `null` vorbelegt und wird per Index gefüllt.
- `bpmn-18`, `bpmn-20`: Manual Tasks ignorieren Mappings.
- `bpmn-22`: Die Auswahl der Instanz ist nicht deterministisch.
- `bpmn-28`: `numberOfCompletedInstances` fehlt.
- `bp-cfg-04`: DMN ohne Treffer ergibt immer `null`, nicht `[]` oder `0`.
- `dmn-05`: Eine Decision Table wird über die Decision-ID referenziert, eine Literal Expression über den Variablennamen. Der Decision Name geht nicht.
- `mi-output-race` (c8): Das beschriebene Symptom kann mit `outputElement = output` so nicht auftreten.
- `unique-no-match` (c8): Eine Auffangregel aus Strichen verletzt UNIQUE.
- `drd-input-data` (c8): Führendes `=` in DMN ist ein Deployment-Fehler, kein `null`.
- `execution-listener-scope`, `listener-choice` (c8): Nicht jedes Element kann Start- und End-Listener.

### Connectors und Worker

- `boss-09`, `conn-07`: Der AI Agent liegt auf dem Ad-hoc-Subprozess, nicht darin. Alternativ steht er als Task außerhalb.
- `boss-19`: Backoff muss `@"PT1M"` sein. `camunda.secrets` gibt es in 8.8 nicht.
- `conn-06`: 25 MB passen nicht zu den Limits (10 MB Upload in SaaS, 4 MB für IDP).
- `conn-13`: Die `metadata`-Felder von Kafka gibt es nicht. Connector-Deduplizierung ist keine Nachrichten-Deduplizierung.
- `ext-06`: Die Worker-Einstellung heißt `maxJobsActive`.
- `ext-17`: Backpressure ist über REST 503, nicht 429.
- `ext-24`: Nur Timer-Starts laufen fest auf Partition 1.
- `webhook-xml-key` (c8): `request.headers["x-order-id"]` ergibt `null`.
- `connector-result-expression` (c8): `response` gibt es auch in der Error Expression.
- `update-job-timeout` (c8): Der Timeout wird in Millisekunden angegeben, nicht als `PT3M`.
- `job-streaming-protocol` (c8): Auch User-Task-Operationen gehen nur über REST.

### Forms, Betrieb, Setup

- `form-09`: Öffentliche Startformulare gibt es nur in SaaS.
- `form-12`: `computeOn` kennt nur `change` und `presubmit`, kein `both`.
- `user-task-listener-deny` (c8): User Task Listener können keinen BPMN Error werfen. Ablehnbar sind nur `assigning`, `updating` und `completing`.
- `ops-09`: Play nutzt den gewählten Dev-Cluster, keinen eigenen kurzlebigen.
- `boss-16`: „Batch Delete“ in Operate ist nicht dokumentiert, nur das Löschen einzelner beendeter Instanzen.
- `process-app-production-stage` (c8): Die Beschränkung auf Admins ist nur der Default und änderbar.
- `devenv-01`: Die Docker-Variante von c8run braucht kein lokales Java.
- `devenv-02`, `devenv-05`: Kubernetes mit Helm ist für Produktion empfohlen, nicht Pflicht.
- `feel-age` (c8): Nur der Doku-Link ist falsch.

## Zweite Runde: OK-Urteile von Antigravity

Alle Items, die bisher nur das OK von Antigravity hatten, wurden einzeln gelesen. Elf davon sind geändert, dazu `bpmn-11` mit derselben Aussage wie `boss-08`.

| ID | Was war | Jetzt | Beleg |
|---|---|---|---|
| `form-01` (falsch) | Ein Formular mit dem Key `order.shipping.city` lösche die anderen Felder von `order`. Tasklist 8.8 mischt die Formulardaten aber vor dem Absenden in das vorhandene Objekt. | Neue Frage: Gruppenpfad plus Key ergibt verschachtelte Daten. | Quelle (`mergeVariables.ts`, stable/8.8), Doku |
| `boss-20` (falsch) | Gleicher Fehler wie `form-01`, bei der früheren Überarbeitung übersehen. | Neue Frage: Korrektur in `creating`, Ablehnung in `completing`. | Quelle, Doku |
| `form-07` (ungenau) | Alle fünf Listener-Events könnten ablehnen. | Nur `assigning`, `updating` und `completing`. | Doku |
| `form-06`, `form-14` (ungenau) | Kandidatengruppen bestimmten, wer den Task sieht. | Das gilt nur im V1-Modus. Standard in 8.8 ist Tasklist V2. | Doku |
| `feel-pred-05`, `feel-fix-06`, `feel-month-end` (c8) | 31. Januar plus ein Monat. Steht nicht in den geprüften Doku-Seiten. | Daten ohne Monatsende. | Doku |
| `feel-fix-02`, `fix-sum-open` (c8) | `sum([])` ergebe `null`. Steht nicht in der Doku. | Aufgabe bleibt, die Aussage ist raus. | Doku |
| `boss-08`, `bpmn-11` | `votes = ["REJECT", null, null]` nach vorzeitigem Ende. Steht so nicht in der Doku. | Nur noch: gesammelte Ergebnisse bleiben erhalten. | Doku |

## Was offen bleibt

- **OK-Urteile von Antigravity:** Nachgeprüft, siehe Abschnitt "Zweite Runde". Jedes Item wurde gelesen, die kritischen Aussagen wurden an der Doku geprüft. Ein Live-Test auf der Engine lief dabei nicht.
- **Nachgeprüft am 16.12.2026:** Die elf vorher nicht vollständig belegten Items sind geprüft. Ohne inhaltliche Änderung, nur mit Quelle ergänzt: `form-03`, `form-10`, `form-13`, `ops-11`. Nebenaussagen korrigiert: `form-11` (Sortieren nicht dokumentiert), `dmn-15` (EvaluateDecision kam mit 8.2), `ops-13`, `ops-17`, `ops-18`, `boss-04`, `boss-20` (`creating` darf den Assignee nur setzen, wenn der Prozess keinen vorgibt). Das Verhalten von `readonly`, `disabled` und `hide` steht nicht in der Camunda-Doku, sondern im Changelog und README von form-js.
- **Danach umgebaut (Maßstab: es muss in der Doku stehen):** `form-03` (Textfeld schreibt Zahlen als String zurück) und `form-10` (Dynamic List: Pfad und Anzahl der Einträge) sind neue Fragen aus der Forms-Doku. In `boss-20` ist der Teil zu `readonly` und `disabled` entfernt. Interne Incident-Namen wie `EXTRACT_VALUE_ERROR` sind in allen Fragen durch "Incident" ersetzt, weil sie in den geprüften Doku-Seiten nicht vorkommen. Die Funde oben nennen sie noch.
- **Letzter Testlauf blockiert:** `fix-default-nested` und `mi-output-race` stützen sich nur auf die Doku. Bei `ext-27` kommt der Live-Test von `boss-06` dazu.
- **Teilaspekte nur von Antigravity:** der richtige Name des Größenfehlers in `conn-06`, die Retry-Voreinstellung der SDKs in `ext-17` und Token Simulation im Desktop Modeler in `bp-ops-03`.

## Wichtige Doku-Seiten

- [DMN Hit Policies](https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-table-hit-policy/)
- [Decision Requirements Graph](https://docs.camunda.io/docs/8.8/components/modeler/dmn/decision-requirements-graph/)
- [Error Events](https://docs.camunda.io/docs/8.8/components/modeler/bpmn/error-events/)
- [Message Events](https://docs.camunda.io/docs/8.8/components/modeler/bpmn/message-events/)
- [Messages](https://docs.camunda.io/docs/8.8/components/concepts/messages/)
- [Variables](https://docs.camunda.io/docs/8.8/components/concepts/variables/)
- [Multi-Instance](https://docs.camunda.io/docs/8.8/components/modeler/bpmn/multi-instance/)
- [User Task Listeners](https://docs.camunda.io/docs/8.8/components/concepts/user-task-listeners/)
- [Execution Listeners](https://docs.camunda.io/docs/8.8/components/concepts/execution-listeners/)
- [FEEL Engines](https://docs.camunda.io/docs/8.8/components/modeler/feel/what-is-feel/)
- [Connectors und Secrets](https://docs.camunda.io/docs/8.8/components/connectors/use-connectors/)
- [Connector SDK](https://docs.camunda.io/docs/8.8/components/connectors/custom-built-connectors/connector-sdk/)
- [Kafka Connector](https://docs.camunda.io/docs/8.8/components/connectors/out-of-the-box-connectors/kafka/)
- [AI Agent Connector](https://docs.camunda.io/docs/8.8/components/connectors/out-of-the-box-connectors/agentic-ai-aiagent/)
- [Zeebe gRPC API](https://docs.camunda.io/docs/8.8/apis-tools/zeebe-api/gateway-service/)
- [REST oder gRPC](https://docs.camunda.io/docs/8.8/apis-tools/choose-between-rest-and-grpc/)
- [Partitionen](https://docs.camunda.io/docs/8.8/components/zeebe/technical-concepts/partitions/)
- [Supported Environments](https://docs.camunda.io/docs/8.8/reference/supported-environments/)
- [Web Modeler Versions](https://docs.camunda.io/docs/8.8/components/modeler/web-modeler/versions/)
