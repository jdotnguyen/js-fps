# Spec Delta

## ADDED Requirements

### Requirement: Exporter-prefixed mutant rigs map onto the shared skeleton
An imported rigged enemy model whose bones carry exporter prefixes such as `Bone_SM_`, `null_`, or `_guideBn_` SHALL map its pelvis, spine, neck, head, and all four limbs onto the shared 21-joint skeleton, straighten cleanly facing `-Z` even when bound mid-stride, and preserve severable limb pieces with hit capsules.

#### Scenario: Rusher mutant model prepares cleanly
- **WHEN** the compressed `rusher` GLB model is prepared
- **THEN** every required joint (`pelvis`, `spine`, `chest`, `neck`, `head`, and left/right upper arms, forearms, hands, thighs, shins, and feet) is mapped and stands facing `-Z`
- **AND** every limb has mesh pieces and stays within the crowd triangle budget (< 30,000 triangles)
- **AND** existing imported body models map to the exact same joints and pivots as before
