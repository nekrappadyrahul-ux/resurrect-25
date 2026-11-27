import type { AnalysisPayload, ChatMessage, SummaryMode } from './types';

export const SAMPLE_DOCUMENT_NAME = 'Fault-Tolerant Distributed Consensus Systems.md';

export const SAMPLE_DOCUMENT_TEXT = `[Page 1]
Chapter 1: Foundations of Distributed Consensus
Distributed systems coordinate state across independent machines over unreliable networks. Consensus protocols ensure all non-faulty nodes agree on a single sequence of state transitions even when nodes crash or messages arrive out of order. In 1985, Fischer, Lynch, and Paterson proved the FLP impossibility result: no deterministic consensus protocol can guarantee both safety and liveness in a purely asynchronous network if even one node can fail silently.

[Page 2]
Chapter 2: Paxos, Raft, and Quorum Intersection
Practical systems circumvent FLP by relying on partial synchrony—assuming the network behaves reliably long enough to elect a leader. Paxos (1989) introduced two-phase quorum voting, where any two majorities of N nodes share at least one overlapping node (quorum intersection). Raft (2014) decomposed consensus into three explicit subproblems: leader election via randomized timeouts, log replication from leader to followers, and safety constraints restricting which candidates can win elections.

[Page 3]
Chapter 3: Latency and Throughput Benchmarks
Controlled cluster measurements across 3-node, 5-node, and 7-node quorum configurations show how replication fan-out impacts commit latency. With 3 nodes, median commit latency was 4.2 ms at 18,400 ops/sec. With 5 nodes, median commit latency rose to 6.8 ms at 14,900 ops/sec. With 7 nodes, median commit latency reached 10.5 ms at 11,200 ops/sec, demonstrating the trade-off between fault tolerance and write coordination overhead.

[Page 4]
Chapter 4: Replication Workflow and Recovery
State-machine replication follows a deterministic four-stage workflow: (1) Client Request Submission to the current leader, (2) Append-Only Log Entry persistence on local storage, (3) Parallel AppendEntries broadcast to quorum followers, and (4) Majority Acknowledgment followed by state-machine commit and client response. When a partitioned leader reconnects, higher term numbers immediately step it down so uncommitted entries cannot diverge from the committed prefix.`;

export function buildSampleAnalysis(mode: SummaryMode): AnalysisPayload {
  const modeSummaries: Record<SummaryMode, AnalysisPayload['summary']> = {
    beginner: {
      title: 'Fault-Tolerant Distributed Consensus Systems',
      mode: 'beginner',
      generatedAt: new Date().toISOString(),
      overview:
        'This guide explains how multiple computers stay in agreement even when cables disconnect or servers crash. Instead of expecting every machine to behave perfectly, consensus algorithms like Paxos and Raft use majority voting (quorums) and a single elected leader to keep a shared log consistent.',
      sections: [
        {
          heading: '1. Why Agreement Across Computers Is Hard (FLP Result)',
          pageRange: 'Page 1',
          content:
            'Over a network, a server cannot easily tell whether another server has crashed or is simply slow to respond. The 1985 FLP impossibility theorem proved that in a completely unpredictable network, no deterministic algorithm can promise both never making a wrong decision (safety) and always finishing (liveness) if even one server fails.',
          keyPoints: [
            'Safety means nodes never agree on conflicting values.',
            'Liveness means the system eventually makes progress.',
            'Real systems work around FLP by using timeouts and assuming the network eventually stabilizes (partial synchrony).',
          ],
        },
        {
          heading: '2. How Paxos and Raft Reach Agreement',
          pageRange: 'Page 2',
          content:
            'Both Paxos and Raft rely on majority voting called a quorum. Because any two majorities out of N servers overlap by at least one server, new leaders always learn about previously committed decisions. Raft makes this easier to understand by splitting the job into leader election, log replication, and election safety.',
          keyPoints: [
            'Randomized election timers prevent servers from endlessly splitting votes.',
            'Only the elected leader accepts writes and copies them to followers.',
          ],
        },
        {
          heading: '3. The Cost of Adding More Servers',
          pageRange: 'Pages 3–4',
          content:
            'Adding more servers lets the system survive more failures, but every write must wait for a larger majority to reply. Moving from 3 to 7 servers increases median write latency from 4.2 ms to 10.5 ms while throughput drops from 18,400 to 11,200 operations per second.',
          keyPoints: [
            '3 servers tolerate 1 crash; 5 tolerate 2; 7 tolerate 3.',
            'Higher term numbers automatically demote an old isolated leader when it reconnects.',
          ],
        },
      ],
      definitions: [
        {
          term: 'Quorum Intersection',
          definition:
            'A majority-voting rule where any two majority groups share at least one common node, ensuring previous decisions are never forgotten.',
          pageRef: 'Page 2',
        },
        {
          term: 'Partial Synchrony',
          definition:
            'An assumption that networks may delay messages temporarily, but eventually deliver them within a bounded time so leaders can be elected.',
          pageRef: 'Page 2',
        },
        {
          term: 'Term Number',
          definition:
            'A monotonically increasing logical epoch in Raft used to detect stale leaders and prevent conflicting writes.',
          pageRef: 'Page 4',
        },
      ],
      keyTakeaways: [
        'Distributed consensus guarantees a single consistent history across independent machines despite crashes.',
        'Raft improves understandability by separating leader election, log replication, and safety rules.',
        'Larger clusters improve fault tolerance at the direct cost of higher write latency and lower throughput.',
      ],
      examples: [
        'In a 5-node cluster, any write needs 3 acknowledgments (majority). If 2 nodes fail, the remaining 3 still form a quorum and keep operating.',
        'If an old leader from Term 4 reconnects after Term 5 was elected, receiving a Term 5 message forces it to step down immediately.',
      ],
      conclusion:
        'Fault-tolerant storage systems balance resilience against coordination delay by combining majority quorums, randomized leader election, and strict term ordering.',
    },
    intermediate: {
      title: 'Fault-Tolerant Distributed Consensus Systems',
      mode: 'intermediate',
      generatedAt: new Date().toISOString(),
      overview:
        'An examination of distributed state-machine replication, tracing the theoretical boundary set by FLP impossibility, the quorum mechanics of Paxos and Raft, empirical latency-throughput trade-offs across cluster sizes, and log recovery guarantees.',
      sections: [
        {
          heading: 'FLP Impossibility & Partial Synchrony',
          pageRange: 'Page 1–2',
          content:
            'The 1985 FLP result establishes that deterministic asynchronous consensus cannot simultaneously preserve safety and liveness under single-node crash faults. Practical protocols adopt partial synchrony so timeouts can trigger reliable leader election.',
          keyPoints: [
            'Safety is preserved unconditionally; liveness depends on eventual message delivery.',
            'Randomized timeouts break symmetric split-vote scenarios.',
          ],
        },
        {
          heading: 'Quorum Mechanics: Paxos vs. Raft',
          pageRange: 'Page 2',
          content:
            'Paxos (1989) achieves agreement via two-phase quorum voting relying on majority overlap. Raft (2014) structures the identical safety foundation into leader election, log replication via AppendEntries, and leader completeness constraints.',
          keyPoints: [
            'Quorum intersection guarantees any new leader holds all committed entries.',
            'Candidates with stale logs are rejected during RequestVote.',
          ],
        },
        {
          heading: 'Empirical Cluster Scaling & Commit Pipeline',
          pageRange: 'Pages 3–4',
          content:
            'Benchmarks show commit latency rising from 4.2 ms (3 nodes, 18,400 ops/s) to 6.8 ms (5 nodes, 14,900 ops/s) and 10.5 ms (7 nodes, 11,200 ops/s). Replication proceeds through request submission, local WAL append, parallel broadcast, and majority commit.',
          keyPoints: [
            'Write amplification and quorum round-trips constrain throughput as N grows.',
            'Higher term numbers invalidate partitioned leaders on reconnection.',
          ],
        },
      ],
      definitions: [
        {
          term: 'FLP Impossibility',
          definition:
            'Proof that no deterministic asynchronous consensus protocol guarantees both safety and liveness under crash failures.',
          pageRef: 'Page 1',
        },
        {
          term: 'Quorum Intersection',
          definition:
            'Mathematical property ensuring two majorities of size > N/2 share at least one replica.',
          pageRef: 'Page 2',
        },
      ],
      keyTakeaways: [
        'Partial synchrony enables practical liveness while keeping safety unconditional.',
        'Raft decomposes consensus into orthogonal leader election, replication, and safety invariants.',
        'Scaling from 3 to 7 nodes increases median latency by 2.5x while reducing throughput by 39%.',
      ],
      examples: [
        '5-node cluster benchmark: 6.8 ms median commit latency at 14,900 ops/sec.',
      ],
      conclusion:
        'Choosing cluster size requires weighing failure tolerance against the measurable coordination latency of majority replication.',
    },
    deep: {
      title: 'Fault-Tolerant Distributed Consensus Systems',
      mode: 'deep',
      generatedAt: new Date().toISOString(),
      overview:
        'Compressed synthesis of consensus theory, quorum replication protocols, and measured scaling limits.',
      sections: [
        {
          heading: 'Core Architecture & Safety Invariants',
          pageRange: 'Pages 1–4',
          content:
            'Asynchronous deterministic consensus cannot guarantee both safety and liveness (FLP, 1985); systems assume partial synchrony for liveness while enforcing unconditional safety via majority quorum intersection (Paxos 1989, Raft 2014). Raft enforces leader completeness and monotonic term fencing across a four-step WAL-to-quorum commit pipeline. Cluster benchmarks quantify the replication cost: 3 nodes (4.2 ms, 18.4k ops/s), 5 nodes (6.8 ms, 14.9k ops/s), 7 nodes (10.5 ms, 11.2k ops/s).',
          keyPoints: [
            'Safety invariant: intersecting majorities + term fencing.',
            'Throughput scales inversely with quorum fan-out.',
          ],
        },
      ],
      definitions: [
        {
          term: 'Quorum Intersection',
          definition: 'Any two sets of > N/2 replicas share >= 1 node carrying committed state.',
          pageRef: 'Page 2',
        },
      ],
      keyTakeaways: [
        'FLP bounds asynchronous liveness; partial synchrony resolves it.',
        'Quorum overlap + term monotonicity prevent split-brain divergence.',
        '7-node replication adds +6.3 ms median latency over 3-node clusters.',
      ],
      examples: [],
      conclusion:
        'Consensus protocols trade coordination latency for deterministic fault-tolerant state consistency.',
    },
  };

  return {
    documentMeta: {
      fileName: SAMPLE_DOCUMENT_NAME,
      fileType: 'MD',
      fileSize: 2140,
      pageCount: 4,
      wordCount: 312,
      chunkCount: 2,
      isSample: true,
      modelUsed: 'sample-deterministic-preview',
    },
    summary: modeSummaries[mode],
    concepts: [
      {
        id: 'quorum-intersection',
        name: 'Quorum Intersection',
        category: 'concept',
        definition: 'Property that any two majority subsets of N nodes share at least one common node.',
        explanation:
          'Ensures that every newly elected leader or read/write quorum observes the latest committed log index.',
        importanceScore: 94,
        importanceRationale: 'AI-estimated heuristic: foundational invariant underlying both Paxos and Raft.',
        sourcePage: 'Page 2',
        chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
        relatedConcepts: ['Paxos', 'Raft', 'Leader Completeness'],
        sourcePassage:
          'Paxos (1989) introduced two-phase quorum voting, where any two majorities of N nodes share at least one overlapping node.',
      },
      {
        id: 'flp-impossibility',
        name: 'FLP Impossibility',
        category: 'idea',
        definition: 'No deterministic asynchronous consensus protocol achieves both safety and liveness under a single crash.',
        explanation:
          'Motivates partial synchrony assumptions and randomized election timeouts in practical clusters.',
        importanceScore: 88,
        importanceRationale: 'AI-estimated heuristic: establishes the theoretical boundary motivating timeouts.',
        sourcePage: 'Page 1',
        chapter: 'Chapter 1: Foundations of Distributed Consensus',
        relatedConcepts: ['Partial Synchrony', 'Leader Election'],
        sourcePassage:
          'In 1985, Fischer, Lynch, and Paterson proved the FLP impossibility result: no deterministic consensus protocol can guarantee both safety and liveness in a purely asynchronous network.',
      },
      {
        id: 'raft-protocol',
        name: 'Raft Consensus',
        category: 'entity',
        definition: 'Decomposed consensus protocol separating leader election, log replication, and safety.',
        explanation:
          'Uses randomized election timers, AppendEntries RPCs, and monotonic term numbers to fence stale leaders.',
        importanceScore: 91,
        importanceRationale: 'AI-estimated heuristic: central protocol architecture analyzed across chapters 2 and 4.',
        sourcePage: 'Page 2',
        chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
        relatedConcepts: ['Quorum Intersection', 'Term Fencing', 'AppendEntries'],
        sourcePassage:
          'Raft (2014) decomposed consensus into three explicit subproblems: leader election via randomized timeouts, log replication from leader to followers, and safety constraints.',
      },
      {
        id: 'partial-synchrony',
        name: 'Partial Synchrony',
        category: 'concept',
        definition: 'Network model assuming message delays eventually stabilize below an unknown bound.',
        explanation:
          'Allows protocols to use timeouts for liveness without compromising safety during arbitrary delays.',
        importanceScore: 82,
        importanceRationale: 'AI-estimated heuristic: bridges theoretical FLP limits and production deployments.',
        sourcePage: 'Page 2',
        chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
        relatedConcepts: ['FLP Impossibility', 'Leader Election'],
        sourcePassage:
          'Practical systems circumvent FLP by relying on partial synchrony—assuming the network behaves reliably long enough to elect a leader.',
      },
      {
        id: 'term-fencing',
        name: 'Monotonic Term Fencing',
        category: 'concept',
        definition: 'Logical clock epochs that force partitioned leaders with lower terms to step down.',
        explanation:
          'Prevents stale leaders from committing divergent entries upon network recovery.',
        importanceScore: 85,
        importanceRationale: 'AI-estimated heuristic: critical operational safety mechanism during network partitions.',
        sourcePage: 'Page 4',
        chapter: 'Chapter 4: Replication Workflow and Recovery',
        relatedConcepts: ['Raft Consensus', 'State-Machine Replication'],
        sourcePassage:
          'When a partitioned leader reconnects, higher term numbers immediately step it down so uncommitted entries cannot diverge from the committed prefix.',
      },
      {
        id: 'quorum-latency-tradeoff',
        name: 'Replication Latency Trade-off',
        category: 'topic',
        definition: 'Increase in commit latency and drop in throughput as quorum size scales from 3 to 7 nodes.',
        explanation:
          'Waiting for larger majorities increases tail coordination delay and leader fan-out cost.',
        importanceScore: 79,
        importanceRationale: 'AI-estimated heuristic: directly supported by benchmark data in Chapter 3.',
        sourcePage: 'Page 3',
        chapter: 'Chapter 3: Latency and Throughput Benchmarks',
        relatedConcepts: ['Quorum Intersection', 'AppendEntries'],
        sourcePassage:
          'With 3 nodes, median commit latency was 4.2 ms at 18,400 ops/sec... With 7 nodes, median commit latency reached 10.5 ms at 11,200 ops/sec.',
      },
    ],
    chapters: [
      {
        id: 'ch-1',
        title: 'Chapter 1: Foundations of Distributed Consensus',
        level: 1,
        pageRange: 'Page 1',
        summary: 'Defines safety, liveness, and the 1985 FLP impossibility result.',
        topics: ['State Coordination', 'FLP Impossibility', 'Asynchronous Networks'],
      },
      {
        id: 'ch-2',
        title: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
        level: 1,
        pageRange: 'Page 2',
        summary: 'Contrasts Paxos two-phase quorums with Raft decomposition under partial synchrony.',
        topics: ['Partial Synchrony', 'Paxos', 'Raft', 'Quorum Intersection'],
      },
      {
        id: 'ch-3',
        title: 'Chapter 3: Latency and Throughput Benchmarks',
        level: 1,
        pageRange: 'Page 3',
        summary: 'Quantifies commit latency and ops/sec across 3-, 5-, and 7-node clusters.',
        topics: ['Cluster Sizing', 'Commit Latency', 'Throughput'],
      },
      {
        id: 'ch-4',
        title: 'Chapter 4: Replication Workflow and Recovery',
        level: 1,
        pageRange: 'Page 4',
        summary: 'Details the four-stage WAL-to-commit pipeline and term-based leader demotion.',
        topics: ['AppendEntries', 'Log Persistence', 'Term Fencing'],
      },
    ],
    graph: {
      nodes: [
        {
          id: 'distributed-consensus',
          label: 'Distributed Consensus',
          type: 'topic',
          importance: 98,
          pageRef: 'Page 1',
          chapter: 'Chapter 1: Foundations of Distributed Consensus',
          explanation: 'Agreement on a single ordered log across independent fault-prone machines.',
          sourcePassage: 'Consensus protocols ensure all non-faulty nodes agree on a single sequence of state transitions.',
          relatedConcepts: ['FLP Impossibility', 'Raft Consensus', 'Paxos'],
        },
        {
          id: 'flp-impossibility',
          label: 'FLP Impossibility',
          type: 'idea',
          importance: 88,
          pageRef: 'Page 1',
          chapter: 'Chapter 1: Foundations of Distributed Consensus',
          explanation: 'No deterministic asynchronous protocol guarantees both safety and liveness under crash faults.',
          sourcePassage: 'Fischer, Lynch, and Paterson proved the FLP impossibility result in 1985.',
          relatedConcepts: ['Distributed Consensus', 'Partial Synchrony'],
        },
        {
          id: 'partial-synchrony',
          label: 'Partial Synchrony',
          type: 'concept',
          importance: 82,
          pageRef: 'Page 2',
          chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
          explanation: 'Assumption that network delays stabilize long enough for leader election.',
          sourcePassage: 'Practical systems circumvent FLP by relying on partial synchrony.',
          relatedConcepts: ['FLP Impossibility', 'Raft Consensus'],
        },
        {
          id: 'quorum-intersection',
          label: 'Quorum Intersection',
          type: 'concept',
          importance: 94,
          pageRef: 'Page 2',
          chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
          explanation: 'Any two majorities share at least one overlapping replica.',
          sourcePassage: 'Any two majorities of N nodes share at least one overlapping node.',
          relatedConcepts: ['Paxos', 'Raft Consensus', 'Replication Latency'],
        },
        {
          id: 'paxos',
          label: 'Paxos',
          type: 'entity',
          importance: 80,
          pageRef: 'Page 2',
          chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
          explanation: '1989 protocol introducing two-phase quorum voting.',
          sourcePassage: 'Paxos (1989) introduced two-phase quorum voting.',
          relatedConcepts: ['Quorum Intersection', 'Distributed Consensus'],
        },
        {
          id: 'raft-consensus',
          label: 'Raft Consensus',
          type: 'entity',
          importance: 91,
          pageRef: 'Page 2',
          chapter: 'Chapter 2: Paxos, Raft, and Quorum Intersection',
          explanation: 'Decomposes consensus into leader election, log replication, and safety.',
          sourcePassage: 'Raft (2014) decomposed consensus into three explicit subproblems.',
          relatedConcepts: ['Quorum Intersection', 'Term Fencing', 'AppendEntries'],
        },
        {
          id: 'term-fencing',
          label: 'Monotonic Term Fencing',
          type: 'concept',
          importance: 85,
          pageRef: 'Page 4',
          chapter: 'Chapter 4: Replication Workflow and Recovery',
          explanation: 'Higher term numbers immediately step down stale partitioned leaders.',
          sourcePassage: 'Higher term numbers immediately step it down so uncommitted entries cannot diverge.',
          relatedConcepts: ['Raft Consensus'],
        },
        {
          id: 'replication-latency',
          label: 'Replication Latency',
          type: 'topic',
          importance: 79,
          pageRef: 'Page 3',
          chapter: 'Chapter 3: Latency and Throughput Benchmarks',
          explanation: 'Commit latency rises from 4.2 ms (3 nodes) to 10.5 ms (7 nodes).',
          sourcePassage: 'With 7 nodes, median commit latency reached 10.5 ms at 11,200 ops/sec.',
          relatedConcepts: ['Quorum Intersection'],
        },
      ],
      edges: [
        { source: 'flp-impossibility', target: 'distributed-consensus', relation: 'bounds', weight: 3 },
        { source: 'partial-synchrony', target: 'flp-impossibility', relation: 'circumvents', weight: 3 },
        { source: 'paxos', target: 'quorum-intersection', relation: 'uses', weight: 3 },
        { source: 'raft-consensus', target: 'quorum-intersection', relation: 'relies on', weight: 3 },
        { source: 'raft-consensus', target: 'partial-synchrony', relation: 'assumes', weight: 2 },
        { source: 'raft-consensus', target: 'term-fencing', relation: 'enforces', weight: 3 },
        { source: 'quorum-intersection', target: 'replication-latency', relation: 'drives', weight: 2 },
        { source: 'raft-consensus', target: 'distributed-consensus', relation: 'implements', weight: 3 },
      ],
    },
    topicDistribution: [
      {
        topic: 'Consensus Theory & Safety',
        count: 108,
        percentage: 35,
        methodExplanation: 'Estimated from word share across Chapter 1 and safety passages.',
      },
      {
        topic: 'Protocol Architecture (Paxos/Raft)',
        count: 96,
        percentage: 31,
        methodExplanation: 'Estimated from word share in Chapter 2 protocol mechanics.',
      },
      {
        topic: 'Performance & Cluster Benchmarks',
        count: 58,
        percentage: 18,
        methodExplanation: 'Estimated from word share in Chapter 3 benchmark metrics.',
      },
      {
        topic: 'Replication Workflow & Recovery',
        count: 50,
        percentage: 16,
        methodExplanation: 'Estimated from word share in Chapter 4 pipeline and term recovery.',
      },
    ],
    timeline: [
      {
        dateOrPeriod: '1985',
        title: 'FLP Impossibility Result',
        description: 'Fischer, Lynch, and Paterson prove deterministic asynchronous consensus limits.',
        pageRef: 'Page 1',
      },
      {
        dateOrPeriod: '1989',
        title: 'Paxos Protocol',
        description: 'Two-phase quorum voting formalized for fault-tolerant consensus.',
        pageRef: 'Page 2',
      },
      {
        dateOrPeriod: '2014',
        title: 'Raft Consensus Paper',
        description: 'Understandable decomposition into leader election, log replication, and safety.',
        pageRef: 'Page 2',
      },
    ],
    numericalCharts: [
      {
        title: 'Median Commit Latency by Cluster Size (ms)',
        chartType: 'bar',
        xLabel: 'Cluster Size',
        yLabel: 'Latency (ms)',
        sourceNote: 'Extracted directly from Chapter 3 cluster measurements (Page 3)',
        data: [
          { label: '3 Nodes', value: 4.2 },
          { label: '5 Nodes', value: 6.8 },
          { label: '7 Nodes', value: 10.5 },
        ],
      },
      {
        title: 'Write Throughput by Cluster Size (ops/sec)',
        chartType: 'line',
        xLabel: 'Cluster Size',
        yLabel: 'Ops / Sec',
        sourceNote: 'Extracted directly from Chapter 3 cluster measurements (Page 3)',
        data: [
          { label: '3 Nodes', value: 18400 },
          { label: '5 Nodes', value: 14900 },
          { label: '7 Nodes', value: 11200 },
        ],
      },
    ],
    processDiagram: [
      {
        id: 'step-1',
        title: '1. Client Request Submission',
        description: 'Client sends state mutation command to the current elected leader.',
        dependencies: [],
        phase: 'Ingress',
      },
      {
        id: 'step-2',
        title: '2. Local WAL Persistence',
        description: 'Leader appends entry to its local append-only log before replication.',
        dependencies: ['step-1'],
        phase: 'Durability',
      },
      {
        id: 'step-3',
        title: '3. Parallel AppendEntries Broadcast',
        description: 'Leader replicates log entry to follower nodes in parallel.',
        dependencies: ['step-2'],
        phase: 'Replication',
      },
      {
        id: 'step-4',
        title: '4. Majority Quorum Commit',
        description: 'Once > N/2 nodes acknowledge, leader commits entry and replies to client.',
        dependencies: ['step-3'],
        phase: 'Commit',
      },
    ],
    visualizationsAvailable: {
      knowledgeGraph: true,
      chapterMap: true,
      conceptImportance: true,
      topicDistribution: true,
      timeline: true,
      dataAnalysis: true,
      processDiagram: true,
    },
  };
}

export function answerSampleQuestion(question: string): ChatMessage {
  const q = question.toLowerCase();
  let content = '';
  let citations: ChatMessage['citations'] = [];

  if (q.includes('flashcard')) {
    content =
      'Here are study flashcards grounded in the document:\n\n1. **Q: What does the FLP impossibility result state?**\nA: No deterministic consensus protocol can guarantee both safety and liveness in a purely asynchronous network if even one node can crash silently (Page 1).\n\n2. **Q: Why does quorum intersection preserve safety?**\nA: Any two majorities of N nodes overlap by at least one node, ensuring a new leader observes previously committed entries (Page 2).\n\n3. **Q: How does scaling from 3 to 7 nodes affect commit latency?**\nA: Median commit latency rises from 4.2 ms (18,400 ops/s) to 10.5 ms (11,200 ops/s) due to larger quorum coordination (Page 3).';
    citations = [
      { pageRef: 'Page 1', section: 'Chapter 1', excerpt: 'Fischer, Lynch, and Paterson proved the FLP impossibility result.' },
      { pageRef: 'Page 2', section: 'Chapter 2', excerpt: 'Any two majorities of N nodes share at least one overlapping node.' },
      { pageRef: 'Page 3', section: 'Chapter 3', excerpt: 'With 3 nodes, 4.2 ms... With 7 nodes, 10.5 ms.' },
    ];
  } else if (q.includes('exam') || q.includes('question')) {
    content =
      'Exam practice questions based strictly on this paper:\n\n1. Explain how **partial synchrony** allows Raft and Paxos to make progress despite the 1985 FLP impossibility theorem (Pages 1–2).\n2. Compare the latency and throughput measurements for 3-node vs. 7-node clusters and explain the underlying cause (Page 3).\n3. Describe what happens when an isolated former leader reconnects with a stale term number (Page 4).';
    citations = [
      { pageRef: 'Page 2', section: 'Chapter 2', excerpt: 'Practical systems circumvent FLP by relying on partial synchrony.' },
      { pageRef: 'Page 4', section: 'Chapter 4', excerpt: 'Higher term numbers immediately step it down.' },
    ];
  } else if (q.includes('conclusion') || q.includes('key point') || q.includes('summary')) {
    content =
      'Key points across the document:\n\n- **Theoretical limit:** Asynchronous consensus cannot guarantee both safety and liveness under crash failures (Page 1), so real systems rely on partial synchrony (Page 2).\n- **Quorum safety:** Paxos and Raft rely on intersecting majorities and term fencing to prevent divergent logs (Pages 2, 4).\n- **Measured cost:** Larger quorums increase fault tolerance at the expense of higher commit latency (4.2 ms at 3 nodes vs. 10.5 ms at 7 nodes, Page 3).';
    citations = [
      { pageRef: 'Page 1', section: 'Chapter 1', excerpt: 'FLP impossibility result.' },
      { pageRef: 'Page 3', section: 'Chapter 3', excerpt: 'Demonstrating the trade-off between fault tolerance and write coordination overhead.' },
    ];
  } else {
    const pages = SAMPLE_DOCUMENT_TEXT.split(/\[Page \d+\]/g).filter((s) => s.trim());
    const terms = q.split(/\s+/).filter((w) => w.length >= 4);
    const matched = pages.find((p) => terms.some((t) => p.toLowerCase().includes(t)));
    if (matched) {
      const pageNum = pages.indexOf(matched) + 1;
      content = `Based on **Page ${pageNum}** of the document:\n\n${matched.trim()}`;
      citations = [{ pageRef: `Page ${pageNum}`, section: `Chapter ${pageNum}`, excerpt: matched.trim().slice(0, 140) }];
    } else {
      return {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content:
          'The provided sample document does not contain specific evidence answering that exact query. Try asking about FLP impossibility, Paxos vs. Raft, cluster latency benchmarks (3/5/7 nodes), term fencing, or request flashcards and exam questions.',
        citations: [],
        grounded: false,
        createdAt: new Date().toISOString(),
      };
    }
  }

  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    content,
    citations,
    grounded: true,
    createdAt: new Date().toISOString(),
  };
}
