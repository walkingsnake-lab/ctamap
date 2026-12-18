# Square frame: design notes

## Decisions (owner)
- Wall hang only. Shadowbox style: a separately printed mat (wood or a vibrant filament) and a black back frame.
- Minimal: no knob, light sensor, hood or mic. A new design, not a reuse of the bar case.
- Off-centre cable is fine. USB-C goes in before the back closes.
- Diffuser files come as two objects, one per filament, merged in the slicer.
- Display: visualizers Nebula, Galaxy, Flow, Warp, Ripples, and Cover (Spotify only). No beat pulsing, no tempo sync, no Bars. One clock: analog, Bauhaus style, thin hands. Time overlay in Jersey 20 with a 1 px shadow.
- It must work with no Spotify link. Spotify only, if added (no Deezer).

## Rejected
- Draft 1 (52 mm deep): had the S3 facing the wrong way; the ribbon header is on the USB-C face.
- Draft 2 (20 mm edge, electronics in a recessed open box, cradle desk stand): bulky plastic back, ugly from behind.
- Closed tapered back with a plug-in leg: dropped with the desk stand, to keep it simple.

## Draft 5 (Dec 12): the real panel
- Draft 4's back frame was printed and its posts missed: insert positions had been read off Waveshare's product photo, and this panel (PCB marked P3(2121)64X64-32S-M5.1, a two-board moulding with a centre bar) differs. From the owner's photo, rectified to the 192 mm outline: corner inserts at (+/-88, +/-80), i.e. 176 x 160 centre to centre; mid-side inserts at (+/-87.2, 0); top (-7.4, 88) and bottom (7.4, -88) in front view. The data-in header stands upright at (56.8, 50.6); the 4-pin power header is at (-13.9, 46.2).
- Post tips necked to 8.5 mm for their last 2 mm, so they land on the insert's boss and not on the round boss beside it.
- Screw seats: the 0.3 mm skin left over each post's hole strung across the bore when printed. The four post seats and the four corner counterbores now use the bar tray's sequential bridge (`drawer.floor_bridge_cuts`): first layer a slot the hole's width across the whole bore, second a square, then the round hole. Nothing to poke out. Drawn for 0.2 mm layers (`BRIDGE_LH`).
- Foam washers removed (a part people would have to source): the posts stop 0.5 mm short and the screws pull the panel onto them. Fits panels 13.5-14.5 mm thick.
- The check plate was not what caught this. Print it before the back frame.

## Draft 6 (Dec 13): measured with a rule
- Draft 5's back frame was printed and did not go on: one screw in, the others off. The photo had been scaled to a 192 mm outline, but the outline in the photo is the back of the housing, about 190 x 189 (the LED face is 192). Every position read 1.8% wide and 1.1% tall.
- The owner's steel-rule measurements: corner inserts 173 across (both pairs) and 158 up (both pairs); the top-left insert's near edge 6 mm from the back's left edge and 13 from its top edge. Corners are now (+/-86.5, +/-79.0). The other four inserts and the headers are the photo's, rescaled.
- More float, so a 0.5 mm error still assembles: post holes 5.0 (+/-1.0, was 4.5), mat-screw holes 4.0 (+/-0.5, was 3.4), locating tabs 0.6 clear (was 0.3). Panel screws go in before the mat screws.
- Lesson: a position taken from a photo is not a measurement. Rule or calipers on the part, then the check plate, then the print.

## Why it is 46.5 mm deep
Front to wall: lip 1.2, diffuser 1.7, panel 14 (EST), cavity 17 (the S3's shrouded header is 10.64 tall; 16 allowed with the ribbon plug seated, the plug part EST), board 1.6, stand-offs 3, back frame bed 8. The seated ribbon plug height is the one measurement that moves the depth.

## Review findings applied in draft 4
- Mat screws moved inboard (counterbores broke through the fence); insert holes 8 mm deep; counterbore 6.5 for cap heads.
- Posts stop short of the panel, so the mat's back edge is the only hard stop (draft 4: 1 mm with foam washers; draft 5: 0.5 mm, no washers).
- Diffuser parts export with one shared origin.
- Keyholes: entry 10, slots 4.8 and 5.6 (the wide one gives +/-1 mm on the 116 mm spacing). Wall template added.
- Vents split into 18 mm windows; a 0.3 mm skin under each post's screw seat.
- Cable saddle, tie slots and a strap channel; S3 raised so USB-C plug bodies up to 35 mm fit.
- Locating tabs from the back frame into the mat's bore.
- Check plate holes 3.6 mm and a second notch for orientation. Full-perimeter ring coupons, a post-corner coupon and a stand-off coupon added.

## Open
- Everything about the real panel: thickness, the 8 insert positions, header positions, the snap on its edge.
- Heat (review estimate, +/-40%): about 70% leaves through the front; 10 W is about +24 K at the panel, and PLA softens near 55 C. Cap global brightness so full white reads 1.6 A or less; test for 2 h.
- Power: USB-C is 3 A at most and the S3's path has no documented fuse; a 3 A inline fuse in the panel lead is recommended.
- A 12 mm lift unhooks it; S3 buttons need the back off; the E address jumper must reach HUB75 pin 8.
- Firmware and server side: not designed. A review of sharing the Trackside firmware recommended splitting its platform layer first and keeping this frame's firmware in its own folder outside the `firmware-s3/**` CI filter, with its own signing key.
