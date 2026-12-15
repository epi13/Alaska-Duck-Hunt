import type { CampaignLocationId } from '../core/campaign/campaign-progression';

interface HabitatReference {
  readonly label: string;
  readonly url: string;
  readonly observation: string;
}

// Refuges are regional examples, not claimed game coordinates or season advice.
export const habitatReferences = {
  matsu: {
    label: 'Palmer Hay Flats: fish and wildlife',
    url: 'https://www.adfg.alaska.gov/index.cfm?adfg=palmerhayflats.species',
    observation:
      'The little pools sit behind a sedge fringe. Pintails use the shallow water; the valley ridges belong well behind the flats.',
  },
  cook: {
    label: 'Susitna Flats: fish and wildlife',
    url: 'https://www.adfg.alaska.gov/index.cfm?adfg=susitnaflats.species',
    observation:
      'Look for broad, exposed mud between the saltmarsh and the inlet. Water follows low tidal channels rather than a single pond shore.',
  },
  copper: {
    label: 'Copper River Delta wetland restoration',
    url: 'https://www.newsrelease.adfg.alaska.gov/index.cfm?adfg=habitatrestoration.waterfowlenhancement',
    observation:
      'Glacial silt makes pale bars between the channels. The delta is a stronghold for Dusky Canada Geese; the geese here are watch-only.',
  },
  yk: {
    label: 'Yukon Delta refuge: wildlife',
    url: 'https://www.fws.gov/locations/yukon-delta-national-wildlife-refuge/about-us',
    observation:
      'Dark sloughs split a very low coastal plain. The refuge lists pintails, American Wigeon and Greater Scaup among its principal ducks.',
  },
  interior: {
    label: 'Yukon Flats refuge: about the landscape',
    url: 'https://www.fws.gov/locations/yukon-flats-national-wildlife-refuge/about-us',
    observation:
      'Spruce Grouse stay with the spruce and birch. The wooded slough is a separate pocket for Mallards and Common Goldeneyes.',
  },
  arctic: {
    label: 'Arctic Refuge bird checklist',
    url: 'https://www.fws.gov/node/266098',
    observation:
      'Pintails are regular on the coastal plain, while Greater Scaup are less frequent coastal migrants. The low ground stays open, with no forest around the ponds.',
  },
  aleutian: {
    label: 'Adak seasonal bird checklist',
    url: 'https://www.fws.gov/adak-bird-list',
    observation:
      'The shore is treeless and exposed. Adak records Harlequins, Common Eiders and Greater Scaup in fall, though not all are equally common.',
  },
  southeast: {
    label: 'Tongass: from ridge to estuary',
    url: 'https://research.fs.usda.gov/pnw/forestsandranges/locations/heen',
    observation:
      'Sitka spruce and western hemlock descend toward the saltwater. A mainland estuary can hold dabblers at the edge and goldeneyes out in the channel.',
  },
  tundra: {
    label: 'Selawik refuge bird checklist',
    url: 'https://www.fws.gov/node/267476',
    observation:
      'Here the emphasis is on shallow lakes and sedge between low hummocks. Selawik records pintails, teal and Greater White-fronted Geese.',
  },
  alpine: {
    label: 'Denali: subalpine and alpine zones',
    url: 'https://home.nps.gov/articles/aps-v5-i1-c2.htm',
    observation:
      'This is the willow-and-dwarf-birch belt near treeline, not the high, barren scree. Willow Ptarmigan use the shrubby edge.',
  },
  willow: {
    label: 'Willow Ptarmigan: habitat and appearance',
    url: 'https://www.adfg.alaska.gov/index.cfm?adfg=willowptarmigan.main',
    observation:
      'In winter, both sexes are white with dark tail feathers. Bare willows and snowdrifts sit lower in the valley than the birds’ summer haunts.',
  },
  river: {
    label: 'Creamer’s Field refuge bird checklist',
    url: 'https://www.adfg.alaska.gov/index.cfm?adfg=creamersfield.birds',
    observation:
      'A composite of Interior floodplains: willow at the bends, silt bars and quiet backwaters. Fairbanks-area records include Canada Geese, Mallards, Pintails and teal.',
  },
} satisfies Record<CampaignLocationId, HabitatReference>;

export function habitatReference(location: string): HabitatReference | undefined {
  return Object.hasOwn(habitatReferences, location)
    ? habitatReferences[location as CampaignLocationId]
    : undefined;
}
