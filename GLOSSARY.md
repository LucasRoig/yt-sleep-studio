# yt-sleep-studio

A personal tool for making YouTube videos easier to fall asleep to. It never downloads or alters a video. It records Edits that are applied while the video plays.

## Language

### Content

**Source video**:
A YouTube video exactly as it is published.
_Avoid_: Original video, clip

**Project**:
One Source video together with the Edits made to it.
_Avoid_: Config, configuration, edit list, playlist

**Title**:
The name of a Project, as shown in the Library. It starts as the Source video's title and the user can change it.
_Avoid_: Name, label

**Edit**:
One rule in a Project that changes how part of the Source video plays: either a Cut or a Volume change.
_Avoid_: Effect, modification

**Cut**:
An Edit naming a time range of the Source video that playback skips over. It always takes precedence over a Volume change in the same range.
_Avoid_: Skip, jump, trim

**Volume change**:
An Edit naming a time range of the Source video played at a level between 0 and 1, where 1 is the video's own level. Volume changes never overlap each other. Outside them the level is 1.
_Avoid_: Gain, mute (a Volume change at 0 is still a Volume change)

**Fade**:
An optional ramp duration on a Volume change, used to move gradually into and out of its level.
_Avoid_: Transition, crossfade

### Modes

**Studio**:
The mode where the user places a Project's Edits on a timeline.
_Avoid_: Editor, admin

**Player**:
The mode where the user picks a Project from the library and plays it with its Edits applied.
_Avoid_: Viewer

**Library**:
The list of all Projects. The app's home, where the user opens a Project in the Player or creates a new one.
_Avoid_: Catalog, collection

**Embedded player**:
YouTube's own player, embedded in the app, that plays a Source video. The Player and the Studio's previews play through it.
_Avoid_: Player (that is the mode), video player, iframe

**Original preview**:
Playback in the Studio that ignores the Project's Edits.

**Edited preview**:
Playback in the Studio with the Project's Edits applied, as the Player would play it.
