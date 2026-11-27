/** Copy intended for launch review; company assertions stay explicitly marked as claims. */
export const aboutStory = {
  claim_aboutStoryBeginning: "MedWaste started with a simple question: where does this bag actually go? In many facilities the answer lives on paper, in a phone call, or in someone's memory.",
  claim_aboutObservedGaps: 'Clinics and hospitals deal with the same three gaps: no digital trace of a pickup, no clear record to show for it, and no easy place to order the right containers.',
  claim_aboutProductDescription: "So we designed one calm platform that connects them: scheduled pickups, a digital manifest for every collection that anyone can verify with a code, and a supplies shop organized by waste stream.",
} as const;

export const aboutMilestones = [
  { key: 'idea', labelKey: 'aboutMilestoneIdea', detailKey: 'claim_aboutMilestoneIdeaDetail' },
  { key: 'build', labelKey: 'aboutMilestoneBuild', detailKey: 'claim_aboutMilestoneBuildDetail' },
  { key: 'launch', labelKey: 'aboutMilestoneLaunch', detailKey: 'claim_aboutMilestoneLaunchDetail' },
] as const;

export const aboutPillars = [
  {
    key: 'traceability',
    titleKey: 'aboutPillarTraceability',
    descriptionKey: 'claim_aboutPillarTraceabilityDescription',
    tagKey: 'aboutPillarTraceabilityTag',
  },
  {
    key: 'handling',
    titleKey: 'aboutPillarHandling',
    descriptionKey: 'claim_aboutPillarHandlingDescription',
    tagKey: 'aboutPillarHandlingTag',
  },
  {
    key: 'calm',
    titleKey: 'aboutPillarCalm',
    descriptionKey: 'claim_aboutPillarCalmDescription',
    tagKey: 'aboutPillarCalmTag',
  },
] as const;

export const claim_aboutBuiltInEgypt = 'claim_aboutBuiltInEgypt';
