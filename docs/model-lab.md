# Apartment Ranking Model Lab

**Summary**: Why the project includes a visual scoring sandbox, how it supported model design, and what the current prototype demonstrates.

**Related pages**:

- [Ranking methodology](ranking-methodology.md)
- [MVP implementation](mvp-implementation.md)
- [Canonical listing layer](canonical-listing-layer.md)

---

## Why The Model Lab Exists

The Apartment Ranking Model Lab is an exercise in using AI to accelerate product and model reasoning, not to outsource the model's design to AI.

Without the lab, the design process would still involve trying several scoring approaches, inspecting their behavior, identifying unintuitive outcomes, and revising the rules. The difference is that the lab makes this process visual, interactive, and much faster. A preference or parameter can be changed and its effect on one apartment's feature utility, weighted contribution, eligibility, and total match score can be inspected immediately.

This is a useful AI workflow because the human remains responsible for the assumptions and decisions. AI helps turn a hypothesis into an inspectable prototype quickly. The resulting feedback loop resembles the manual process that would otherwise be used, but removes much of the implementation friction between an idea and the ability to evaluate it.

## What Visual Iteration Revealed

The lab materially changed the model design:

- Price needed both a downside and an upside. Apartments above the target should be penalized, while apartments below it can earn a capped bonus.
- The two sides of the price curve represent different ideas. Budget firmness controls the penalty above the target; savings below the target are a separate benefit and should not become more valuable merely because the user is less willing to overspend.
- Some housing preferences are continuous curves, while others are discrete steps. Rent and living space benefit from smooth curves. Bedrooms and bathrooms are easier to reason about as explicit shortfall and surplus steps.
- “Importance” was doing too many jobs. Price now has a fixed structural weight, while its slider controls overspend tolerance. Amenities retain an importance scale because their primary role is relative preference.
- Core constraints should influence the aggregate more than convenience amenities. The current built-in multipliers are `2×` for price, `1.5×` for bedrooms and bathrooms, and `1×` for everything else.
- A sixth slider position is meaningfully different from a larger weight. It is a hard requirement: “Must stay under” for price and “Must have” for other features. Required features remain in the aggregate: a passing binary requirement contributes 5/5. A failure contributes 0/5 and invokes a global veto, setting the visible listing's total match score to 0 without removing it from comparison.
- A normalized score can exceed 100 when an apartment exceeds expectations. Feature utilities are ordinarily anchored at 5/5 but favorable price, bedroom, bathroom, and living-space outcomes can earn a capped 7/5 bonus.
- Aggregate scoring is a normalized weighted average. Raising the importance of a feature that scores exactly 5/5 increases earned and possible points proportionally, so it does not manufacture a higher match score. Importance instead changes how strongly a miss, surplus, or bonus affects the result.

These decisions were easier to reach by watching curves and contributions change than by reasoning only from formulas or static examples.

## Current Interaction Model

The PS 9 lab lets a user select a real prototype listing and change ranking inputs in real time. It displays:

- the selected apartment's sourced facts;
- clearly labeled synthetic binary amenities;
- the utility curve or discrete step function for the selected feature;
- the apartment's position on that function;
- each feature's weighted contribution;
- eligibility failures from hard requirements;
- evidence coverage for missing source data; and
- the resulting total match score.

The selected-apartment panel remains visible while scrolling so the test case and score stay in view during iteration.

## Settled Scoring Decisions

### Aggregate weights

| Feature group | Built-in multiplier |
| --- | ---: |
| Monthly rent | `2×` |
| Bedrooms | `1.5×` |
| Bathrooms | `1.5×` |
| Living space | `1×` |
| Location and categorical preferences | `1×` |
| Amenities | `1×` |

Price uses a fixed priority of 5 with its `2×` multiplier, giving it an effective aggregate weight of 10. Its slider does not change that weight.

For other features, effective weight is `importance × built-in multiplier`. For example, bedrooms at importance 3 have weight `3 × 1.5 = 4.5`, while an amenity at importance 5 has weight `5 × 1 = 5`. The core multiplier makes bedrooms and bathrooms heavier at the same importance setting; it does not guarantee that a medium-importance room preference outweighs a maximum-importance amenity.

Because the aggregate is normalized, a passing binary amenity always scores 5/5. Changing its importance changes how costly absence would be, but does not award a bonus merely because the apartment contains the amenity. This prevents users from increasing scores simply by selecting more already-present features.

### Price

- Target rent scores 5/5.
- Cheaper rent rises smoothly toward a capped 7/5 bonus.
- The diagnostic view spans 20% below through 10% above the target.
- Budget-firmness positions control only the overspend tolerance: 10%, 7.5%, 5%, 2.5%, and near-zero.
- Near-zero firmness keeps over-budget apartments eligible but applies a severe penalty immediately above the target.
- “Must stay under” invokes the must-have veto when an apartment is over budget: the listing remains visible, but its total match score becomes 0.

### Bedrooms and bathrooms

- Bedrooms: target = 5; one short = -2; every additional bedroom short subtracts another 7; one or more extra = 7.
- Bathrooms: target = 5; half short = -2; every additional half-bath short subtracts another 3.5 (so one short = -5.5); half extra = 6; one or more extra = 7.
- Room deficits are intentionally not capped. A severely undersized apartment should not offset its mismatch merely by being much cheaper. The final match score is floored at 0.
- Signed room utilities are multiplied by importance like positive utilities. Low importance therefore makes a room deficit a relatively small deduction; high importance makes the same deficit substantially more damaging. A must-have failure invokes the global zero-score veto.
- Other preferences remain nonnegative for now: continuous features already express misses through decay, binary absence earns 0, and a failed must-have invokes the global veto.
- The explicit steps reflect how people usually reason about room counts more closely than a smooth decay curve.
- Bedroom and bathroom diagnostic graphs always use a fixed x-axis from 0 through 4 so step functions remain visually comparable when the target changes.

### Living space

- Target space scores 5/5.
- More space rises smoothly toward 7/5; less space declines toward 0.
- The curve uses a tolerance equal to 20% of the user's target.
- The diagnostic view spans 20% below through 40% above the target.
- Missing square footage remains unknown and reduces evidence coverage instead of being treated as zero.

### Amenities and synthetic data

The current listing snapshot does not contain the desired amenity fields. To test the ranking interaction, the PS 9 lab uses a separate deterministic synthetic amenity file. Every synthetic value is visibly labeled and must not be represented as an observed listing fact.

Synthetic amenity probability combines a base prevalence with a positive price-percentile effect, making higher-priced listings more likely, but not guaranteed, to receive an amenity. This data exists only to exercise the model and UI until a reliable listing source is integrated.

## What This Demonstrates About AI-Assisted Product Work

The value of AI here is iteration speed and inspectability. The lab provides a concrete surface for testing human-authored hypotheses:

1. State a behavioral assumption.
2. Express it as a curve, step rule, weight, or eligibility condition.
3. Inspect the result on real-shaped apartment records.
4. Identify outcomes that feel logically inconsistent.
5. Revise the assumption and compare again.

The model is therefore not presented as an AI-generated answer. It is the product of a human-led design loop in which AI reduced the time required to build, visualize, and revise each candidate approach.
