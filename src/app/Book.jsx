import Equation from '../components/Equation';
import {Heading,Icon} from '../components/ui';
import {route} from '../data/catalog';

export const chapters=[
  {id:'question',title:'The original question',sources:'GENESIS_CONTEXT.md · COGNITION-0006/model and benchmark cards',
    text:['GENESIS begins with a narrower question than its philosophical motivation. Can a computational system use the consequences of past observations to represent the present, imagine alternatives and act toward a goal it receives later?',
      'Each experiment specifies the state, the available information and the controls. The evidence moves from a single voltage update to complete bounded tasks, but the connections between those levels must be tested separately.']},
  {id:'spikes',title:'Neural excitability and LIF',sources:'src/neurons/lif.py · GEN-0001',link:['sideways','lif'],
    equation:String.raw`\tau_m\frac{dV}{dt}=-(V-V_{rest})+RI,quad V_{t+\Delta t}=V_t+\frac{\Delta t}{\tau_m}[-(V_t-V_{rest})+RI]`,
    text:['The membrane voltage V leaks toward its resting value. A constant current I pushes toward an equilibrium Vrest + RI. The time constant τₘ controls how fast it approaches that equilibrium. The indicator s becomes one when V reaches threshold and V resets.',
      'With rest −70 mV, threshold −55 mV and resistance 100 MΩ, a 0.15 nA input approaches threshold asymptotically. A larger input can cross it in finite time. Numerical detection occurs at sampled times.'],
    derivation:String.raw`V(t)=V_{rest}+RI(1-e^{-t/\tau_m}),\qquad t_{spike}=\tau_m\log\frac{RI}{RI-(V_{th}-V_{rest})}`},
  {id:'synapse',title:'Synapses, recurrence and plasticity',sources:'src/synapses/trace_stdp.py · src/networks/recurrent.py · src/networks/homeostatic.py',
    equation:String.raw`J_{t+1}=e^{-\Delta t/\tau_s}J_t+Ws_t,\qquad \Delta W=A_+s p_{pre}^T-A_-p_{post}s^T`,
    text:['J is synaptic current, W a signed connection matrix, and s the spike vector. Excitatory and inhibitory inputs sum at the postsynaptic target. Recurrent edges can prolong activity. Excessive sustained excitation competes with stability.',
      'The pre- and postsynaptic traces p encode recent spikes. Potentiation and depression have distinct factors A₊ and A₋. Weight updates are masked and clipped. A separate homeostatic mechanism smooths the firing rate and raises threshold when the estimate exceeds its target.']},
  {id:'rotation',title:'Complex oscillators and temporal state',sources:'src/architectures/equinox.py · src/architectures/chronos.py',link:['sideways','rotation'],
    equation:String.raw`z_{t+1}=\rho e^{i\theta} z_t,\qquad |z_t|=\sqrt{\Re(z_t)^2+\Im(z_t)^2}`,
    text:['In the isolated example, a rotation increments phase by θ per step and retention ρ changes magnitude. The real and imaginary coordinates can be rendered independently of their amplitude and phase.',
      'EQUINOX adds nonlinear growth, saturation, input and recurrent coupling. CHRONOS uses different leakage constants and frequencies across units, following each leaky update with a two-dimensional rotation. The isolated recurrence is an educational example.']},
  {id:'association',title:'Associative memory and contextual routing',sources:'src/architectures/_memory_rules.py · src/architectures/trinity.py',link:['architectures','TRINITY-S'],
    equation:String.raw`h_i=\sum_{j}M_{ij}a_j,\qquad \cos(k,q)=\frac{k\cdot q}{\|k\|\,\|q\|}`,
    text:['An associative matrix M acts on a bipolar code a. In the contextual pathway a gate controls whether a reconstruction is sent onward. In explicit content-addressable storage, a key k competes for retrieval by its cosine similarity to query q.',
      'TRINITY-S and AEON-S2 send contextual feedback into CHRONOS and EQUINOX. Original AEON retains parallel dynamics. Directed Storkey-style updates mask the memory weights and subtract local-field interference. The directed system lacks the ordinary symmetric Hopfield convergence guarantee.']},
  {id:'working-memory',title:'Persistent working memory',sources:'src/cognition/working_memory.py · COGNITION-0005/memory_protocol.py',link:['laboratory','remember'],
    equation:String.raw`m_{t+1}=(1-g_t)m_t+g_t\tanh((x_t-\mu)/\sigma)`,
    text:['The external buffer starts empty. The bounded native value x is standardized by μ and σ, then compressed with tanh. Gate g is either zero or one for the frozen frame-aware policy. A closed gate leaves the value exactly unchanged.',
      'The frozen gate is trained using labeled event roles. A later role-free test learned admission priorities from recurrence. It improved recall on repeated-key queries and lost to FIFO on uniform queries.']},
  {id:'evidence',title:'Evidence, uncertainty and abstention',sources:'src/cognition/synthesis.py · COGNITION-0006/MATHEMATICAL_FOUNDATIONS.md',link:['laboratory','observe'],
    equation:String.raw`p(x\mid o_{1:n})\propto p(x)\prod_{j=1}^n p(o_j\mid x),\quad p(o\mid x)=\begin{cases}1-\epsilon & o=x\\ \epsilon/(q-1) & o\ne x\end{cases}`,
    text:['The model assumes a symmetric channel over q classes. It uses a uniform prior and accumulates independent likelihoods in log space. Each extra acquisition supplies another observation. An erasure contributes no likelihood change.',
      'Coverage and accuracy answer different questions. A model can correctly abstain under complete erasure, and correlated errors can produce high confidence in a wrong answer.']},
  {id:'planning',title:'Learned worlds and bounded planning',sources:'src/cognition/composition.py · COGNITION-0004/noesis_world.py',link:['laboratory','think'],
    equation:String.raw`b_{t+1}(m,j)=\sum_i b_t(m,i) T_{a_t}(m,i,j),\quad N(H)=2^{H+1}-2`,
    text:['A learned transition array T maps an object i to successor j under mode m and action a. The belief b retains uncertainty about both mode and object. Each branch advances an independent belief using fitted transitions.',
      'With two actions, N(H) counts every nonempty prefix up to horizon H. The planner maximizes final target mass, with shortest-path then lexicographic tie-breaking. The evaluator can commit actions and compare their consequences. Receding planning uses new observations after each committed action.']},
  {id:'offline',title:'Generated experience and offline updates',sources:'COGNITION-0006/report.md · benchmarks/gcb1/suite.py',link:['laboratory','dream'],
    equation:String.raw`s_{\text{filter}}=\prod_{t=1}^2\max_j p_t(j)`,
    text:['The offline generator draws two successors from the base model. The confidence filter ranks candidates by the product of the maximum score along the path. All updating arms use the same number of rows.',
      'Generated updates did not reliably improve results relative to matched replay. A confidently generated trajectory can contain systematic model error. Extra real observations supply information outside the original fit.']},
  {id:'initiative',title:'Initiative, changed rules and forgetting',sources:'src/cognition/synthesis.py · benchmarks/gcb1/suite.py',link:['laboratory','initiative'],
    equation:String.raw`\operatorname{request}=\mathbf1[\operatorname{opportunity}\wedge B>0\wedge U\ge20]`,
    text:['The trigger checks whether a processing opportunity exists, whether the remaining budget B is positive, and whether unobserved conditional cells U meet the support threshold. The selector then uses high predictive entropy to propose a query.',
      'The matched externally timed selector tied the internal schedule. A context bank preserves old parameters by allocating new storage under a supplied regime label. Without sufficient changed-rule examples it still performs poorly on changed transitions.']},
  {id:'replication',title:'Independent replication and limits',sources:'COGNITION-0006/BENCHMARK_CARD.md · SCIENTIFIC_LIMITATIONS.md',link:['benchmark','THK'],
    equation:String.raw`\bar x=\frac{1}{n}\sum_i x_i,\qquad s=\sqrt{\frac{\sum_i(x_i-\bar x)^2}{n-1}}`,
    text:['The unit of architecture replication is a separately initialized checkpoint. Task seeds and grouped scorecard records describe repeated data inside a cohort. The reported sample SD captures preliminary across-individual variation.',
      'All nine persistent hybrids met the clean workbench ceiling alongside the strongest conventional systems. Missing information, short exposure and poor transfer remain experimental boundaries. GCB-1 measures defined functional tasks and excludes subjective experience from its hypotheses.']},
];

export default function Book({parts}) {
  const chapter=chapters.find(item=>item.id===parts[1])??chapters[0];
  const index=chapters.indexOf(chapter);
  return <div className="wrap page book-page">
    <Heading label="Genesis Book" title={parts[1]?chapter.title:'A mathematical journey'}>The mechanisms, experiments and limitations behind the observatory.</Heading>
    <div className="book-layout">
      <nav className="book-toc" aria-label="Book chapters"><h2>Contents</h2>{chapters.map(item=><a key={item.id} href={route('book',item.id)}
        aria-current={chapter===item?'page':undefined}>{item.title}</a>)}</nav>
      <article className="book-article"><div className="eyebrow"><span/>Chapter {index+1} of {chapters.length}</div>
        <h2>{chapter.title}</h2>
        {chapter.text.map((p,i)=><div key={p}><p>{p}</p>{i===0&&chapter.equation&&<Equation>{chapter.equation}</Equation>}</div>)}
        {chapter.derivation&&<details><summary>Analytical solution from rest</summary><Equation>{chapter.derivation}</Equation></details>}
        <p className="muted">Sources <code>{chapter.sources}</code></p>
        {chapter.link&&<a className="button secondary small" href={route(...chapter.link)}>Open the related experiment<Icon name="diagonal"/></a>}
        <div className="chapter-navigation">
          {index>0&&<a href={route('book',chapters[index-1].id)}>Previous chapter</a>}
          {index+1<chapters.length&&<a href={route('book',chapters[index+1].id)}>Next chapter</a>}
        </div>
      </article>
    </div>
  </div>;
}
