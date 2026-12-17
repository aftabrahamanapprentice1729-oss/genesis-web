import {mechanisms} from '../data/architectures';

export const inspection={
  input:['The observation starts here.','Provide the model with sensory evidence.','Environment sensors or a prepared bipolar pattern.','The representation is passed into the documented input paths.','A sensory observation.'],
  expand:['The sensory code expands nine readings into a reusable pattern.','Give differently structured neural paths compatible input.','Nine sensor values.','The fixed sensory mapping prepares a bipolar code.','A 64-coordinate pattern.'],
  adam:['ADAM reacts to the observation with a recurrent spiking core.','Preserve the original embodied controller.','Sensory input and recurrent synaptic current.','Excitation and inhibition alter membrane voltage. A unit emits an event when its threshold is reached.','Recurrent features for the body and base value path.','spike'],
  body:['This route assembles the original controller’s features.','Keep body information available to action selection.','Sensory readings, ADAM recurrent features and physiology.','Concatenate the original feature groups.','36 coordinates for the value and world-model routes.'],
  baseValue:['The original value route scores each action.','Retain the documented base controller.','The original 36-coordinate features.','Learned weights score each available action.','Four base action values.'],
  rate:['Activity changes continuously as new input arrives.','Represent the recent sensory drive in a stable, encodable form.','A bipolar sensory pattern.','Each unit integrates input with leakage. The rate state is distinct from the learned associative matrix.','64 continuous coordinates.','rate'],
  encode:['The encoder builds a majority code from the recent observations.','Stabilize the cue before trying associative reconstruction.','Five rate responses from repeated presentations.','Encode each response to bipolar form and accumulate a coordinate-wise majority.','One 64-coordinate bipolar cue.'],
  memory:['The associative store offers a reconstruction of a familiar cue.','Recover a useful contextual pattern from an incomplete observation.','A 64-coordinate encoded cue.','Learned signed connections support recall. The architecture keeps the cue when the gate rejects reconstruction.','A candidate code and a familiarity decision in the gate.','context'],
  gate:['The familiarity gate chooses what to forward.','Use memory when the reconstructed pattern is sufficiently familiar.','The original cue and a recalled candidate.','The documented distance condition selects the recalled or original bipolar representation.','One 64-coordinate pattern for subsequent processing.','context'],
  chronos:['CHRONOS carries traces of events across several timescales.','Give the readout information about recent and slower-changing context.','The sensory code in AEON or the forwarded context in TRINITY-S.','Each unit updates and rotates two real state coordinates. Different units retain different timescales.','128 real coordinates from 64 units.','time'],
  equinox:['EQUINOX follows a rotating nonlinear state.','Provide a dynamical representation sensitive to the input and recent context.','The sensory code in AEON or the forwarded context in TRINITY-S.','Each complex state rotates and changes amplitude with damping and recurrent coupling.','64 complex states represented by 128 real coordinates.','oscillator'],
  pcaC:['This projection condenses the temporal state.','Keep a compact, calibrated summary for fusion.','128 real CHRONOS coordinates.','A fitted, standardized PCA projects the state.','8 coordinates in AEON or 12 in TRINITY-S.'],
  pcaE:['This projection condenses the complex state.','Keep a compact, calibrated summary for fusion.','128 real EQUINOX coordinates.','A separate, fitted PCA projects the state.','8 coordinates in AEON or 12 in TRINITY-S.'],
  quadratic:['Pairwise products let the readout use combinations of both branches.','Capture interactions between temporal and nonlinear features.','The two eight-coordinate projections.','Expand 16 linear features with 136 quadratic terms and project to 48 bounded features.','48 oscillator-derived features.','fusion'],
  fusion:['Fusion combines smaller representations into a shared state.','Give a downstream model access to information from multiple paths.','Projected branch features.','AEON concatenates 48 oscillator-derived and 16 rate-derived coordinates. TRINITY-S expands 24 coordinates with 300 quadratic terms and projects them to 128.','64 features in AEON or 128 in TRINITY-S.'],
  world:['The world model forecasts the next sensor readings and reward.','Give the residual controller action-conditioned predictions.','The body features, integrated state and action.','A learned model produces separate forecasts for four actions.','Nine sensory predictions and one reward per action.','learning'],
  residual:['The residual route contributes an adjustment to the original values.','Use the integrated state without replacing the base controller.','64 integrated coordinates and ten forecast coordinates per action.','Action-specific learned weights score the combined inputs.','Four residual value contributions.'],
  combine:['The action decision combines the original and residual values.','Preserve the body route while allowing learned corrections.','Four base values and four residual values.','Add the scaled residual contribution to each corresponding action.','Four combined values for softmax.'],
  output:['This stage emits the result of the processing sequence.','Make the result available for the next decision or evaluation.','Four combined action values in AEON or four symbol scores in TRINITY-S.','AEON applies softmax to select an embodied action. TRINITY-S exposes the symbol scores and predicted ID.','An action distribution or a predicted symbol.'],
  head:['The prediction head estimates the next symbol.','Test whether the combined features contain useful predictive information.','128 fused features and a bias.','The fitted readout scores the four supported symbols. Optional learning follows an observed target.','Four symbol scores and a predicted ID.'],
};

const equations={
  encode:[String.raw`a_i=\operatorname{sign}\left(\sum_{k=1}^{5} b_{ki}\right)`,'The majority operator combines five encoded observations. b is the bipolar code and i is its coordinate.'],
  pcaC:[String.raw`p=((x-\mu)/\sigma)\,W`,'x is the native state, μ and σ are fitted normalization values, and W represents the fitted projection.'],
  baseValue:[String.raw`Q_A=W_A x_A`,'The original feature vector x enters the fitted action weight matrix W.'],
  residual:[String.raw`\Delta Q_a=V_a^\top f_a`,'V holds the residual weights for action a. f combines the integrated representation and action-conditioned forecast.'],
  combine:[String.raw`Q_a=Q_{A,a}+\lambda\,\Delta Q_a`,'λ is the residual influence. It scales the correction before the action sampler.'],
  head:[String.raw`s=W^\top x+b`,'x is the fused representation, W is the fitted readout, b is its bias and s contains four symbol scores.'],
};
equations.pcaE=equations.pcaC;

export function equationFor(id,architecture,mechanism){
  if(id==='fusion')mechanism=architecture==='AEON'?'compact':'fusion';
  if(id==='output')return architecture==='AEON'?
    [String.raw`\pi(a)=\exp(Q_a/T)/\sum_j\exp(Q_j/T)`,'Q is the combined action value and T is the action temperature.']:
    [String.raw`\widehat y=\arg\max_i s_i`,'The four scores s are supplied by the prediction head.'];
  if (equations[id]) return equations[id];
  if (mechanism) return mechanisms[mechanism].slice(1);
  return null;
}
