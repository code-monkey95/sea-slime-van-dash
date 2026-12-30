; SEA SLIME VAN DASH for NES (NROM-128). An original top-down van game made for Phil.
; Drive round town doing jobs, smash lampposts (heat goes up), lose the police, mind the sneezes.
PPUCTRL   = $2000
PPUMASK   = $2001
PPUSTATUS = $2002
OAMADDR   = $2003
PPUSCROLL = $2005
PPUADDR   = $2006
PPUDATA   = $2007
OAMDMA    = $4014
JOY1      = $4016
OAM       = $0200

BTN_A     = $80
BTN_B     = $40
BTN_SELECT= $20
BTN_START = $10
BTN_UP    = $08
BTN_DOWN  = $04
BTN_LEFT  = $02
BTN_RIGHT = $01

ST_TITLE = 0
ST_PLAY  = 1
ST_BUST  = 2
ST_PAUSE = 3

; hint / message numbers (14-char strings)
H_HERE  = 8
H_ACHOO = 9
H_UNCAL = 10
H_BUST  = 11
H_LATE  = 12
H_DONE  = 13
H_PAUSE = 14
H_SPLAT = 15
H_CASH  = 16
H_BAA   = 17
H_WATCH = 18
H_LEVEL = 19
H_STOP  = 20
H_FLAG  = 21
H_CHIPS = 22
H_PIPIN = 23
H_SPILL = 24
H_OI    = 25
H_MISS  = 26
H_FOLOW = 27
H_TRY   = 28
R_ACHOO = 9
R_COFFEE = 29
R_OIL   = 30
R_CONE  = 31

T_ROAD  = 1
T_PAD   = 6
T_LAMP  = 7

.repeat 26, i
  .charmap $41+i, $20+i
.endrepeat
.repeat 10, i
  .charmap $30+i, $10+i
.endrepeat
.charmap $20, $02

.segment "HEADER"
  .byte $4E, $45, $53, $1A, 8, 0, $21, $00   ; UxROM (mapper 2), 128K PRG, CHR-RAM, vertical mirroring
  .res 8, 0

.segment "ZEROPAGE"
nmi_flag: .res 1
frame:    .res 1
pad:      .res 1
pad_old:  .res 1
pad_new:  .res 1
state:    .res 1
qn:       .res 1
ptr:      .res 2
cx:       .res 1
cy:       .res 1
ctile:    .res 1
tmp:      .res 1
tmp2:     .res 1
tmp3:     .res 1
seed:     .res 1
qhi:      .res 1
qlo:      .res 1
scr:      .res 1
pxl:      .res 1
pxh:      .res 1
pyl:      .res 1
pyh:      .res 1
dir:      .res 1
spd:      .res 1
acc_t:    .res 1
nxl:      .res 1
nxh:      .res 1
bx:       .res 1      ; box test centre
by:       .res 1
cash:     .res 5
best:     .res 5
lives:    .res 1
heat:     .res 1
heat_t:   .res 2
mission:  .res 1
timer_s:  .res 1
timer_f:  .res 1
hint:     .res 1
msg_t:    .res 1
bump_cd:  .res 1
sneeze_t: .res 2
sneeze_n: .res 1
sneeze_d: .res 1
cop_on:   .res 1
cop_dly:  .res 1
cxl:      .res 1
cxh:      .res 1
cyl:      .res 1
cyh:      .res 1
cdir:     .res 1
stimer:   .res 1
bust_why: .res 1
d_mis:    .res 1
d_hint:   .res 1
d_cash:   .res 1
d_time:   .res 1
d_heat:   .res 1
d_lives:  .res 1
burst_t:  .res 1
burst_x:  .res 1
burst_y:  .res 1
siren:    .res 1
mx:       .res 1      ; metasprite draw args
my:       .res 1
mbase:    .res 1
mattr:    .res 1
moam:     .res 1
mflip:    .res 1
coin_on:  .res 1
coinx:    .res 1
coiny:    .res 1
coin_t:   .res 1
shx:      .res 1
shy:      .res 1
shdir:    .res 1
sh_t:     .res 1
hit_cd:   .res 1
carx:     .res 1
cardir:   .res 1
jobs:     .res 1
level:    .res 1
cur_msg:  .res 1
park_t:   .res 1
done_job: .res 1
mtxt:     .res 1
cargo:    .res 1
cp_idx:   .res 1
holds:    .res 1
slips:    .res 1
zone:     .res 1
mkx:      .res 1
mkd:      .res 1
mask_v:   .res 1
r_leg:    .res 1
r_result: .res 1
r_dl:     .res 1
r_dm:     .res 1
r_dh:     .res 1
r_speed:  .res 1
r_max:    .res 1
r_phase:  .res 1
r_stripe: .res 1
r_cu:     .res 1
r_ct:     .res 1
r_segt:   .res 1
r_vx:     .res 1
r_time:   .res 1
r_tf:     .res 1
r_km:     .res 1
r_spawn:  .res 1
r_msgt:   .res 1
r_msgn:   .res 1
r_dirty:  .res 1
r_cd:     .res 1
r_spin:   .res 1
r_blind:  .res 1
r_cp:     .res 2
res_l:    .res 1
res_h:    .res 1
o_on:     .res 3
o_il:     .res 3
o_ih:     .res 3
o_kind:   .res 3
o_lane:   .res 3
m_on:     .res 1
m_song:   .res 1
m_jing:   .res 1
m_pa:     .res 2
m_pb:     .res 2
m_ia:     .res 1
m_ib:     .res 1
m_ta:     .res 1
m_tb:     .res 1

.segment "BSS"
map:    .res 208
attr:   .res 64
queue:  .res 96

.segment "CODE"
.include "tables.inc"

reset:
  sei
  cld
  ldx #$40
  stx $4017
  ldx #$FF
  txs
  inx
  stx PPUCTRL
  stx PPUMASK
  stx $4010
  bit PPUSTATUS
@v1:
  bit PPUSTATUS
  bpl @v1
  lda #0
@clr:
  sta $0000,x
  sta $0100,x
  sta $0300,x
  sta $0400,x
  sta $0500,x
  sta $0600,x
  sta $0700,x
  lda #$FF
  sta $0200,x
  lda #0
  inx
  bne @clr
@v2:
  bit PPUSTATUS
  bpl @v2
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
@pal:
  lda palette,x
  sta PPUDATA
  inx
  cpx #32
  bne @pal
  lda #$0F
  sta $4015
  jsr load_town_chr
  lda #$A7
  sta seed
  lda #%10001000
  sta PPUCTRL
  jmp title

; ======================================================= title / game over
title:
  jsr ppu_off
  lda #<title_nam
  sta ptr
  lda #>title_nam
  sta ptr+1
  jsr load_nt
  jsr hide_all
  jsr ppu_on
  lda #SONG_TOWN
  jsr play_song
  lda #ST_TITLE
  sta state
@w:
  jsr wait_frame
  jsr read_pad
  inc seed
  bne :+
  inc seed
: lda pad_new
  and #BTN_START
  beq @w
  jmp new_game

game_over:
  lda #SONG_OVER
  jsr play_song
  ; keep best cash
  ldx #0
@cmp:
  lda cash,x
  cmp best,x
  bcc @nobest
  bne @isbest
  inx
  cpx #5
  bne @cmp
  jmp @nobest
@isbest:
  ldx #4
@cp:
  lda cash,x
  sta best,x
  dex
  bpl @cp
@nobest:
  jsr ppu_off
  jsr hide_all
  ; clear screen to black
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
  ldy #4
  lda #$02
@cl:
  sta PPUDATA
  inx
  bne @cl
  dey
  bne @cl
  lda #$23
  sta PPUADDR
  lda #$C0
  sta PPUADDR
  ldx #64
  lda #$FF
@ca:
  sta PPUDATA
  dex
  bne @ca
  lda #<str_over1
  ldy #>str_over1
  jsr put_string
  lda #<str_over2
  ldy #>str_over2
  jsr put_string
  lda #<str_over3
  ldy #>str_over3
  jsr put_string
  lda #<str_over4
  ldy #>str_over4
  jsr put_string
  lda #<str_over5
  ldy #>str_over5
  jsr put_string
  ; numbers
  lda #13
  sta cy
  ldx #0
@n1:
  txa
  clc
  adc #17
  sta cx
  lda cash,x
  ora #$10
  sta ctile
  jsr put_now
  inx
  cpx #5
  bne @n1
  lda #16
  sta cy
  ldx #0
@n2:
  txa
  clc
  adc #17
  sta cx
  lda best,x
  ora #$10
  sta ctile
  jsr put_now
  inx
  cpx #5
  bne @n2
  jsr ppu_on
  ldx #90
@hold:
  jsr wait_frame
  dex
  bne @hold
@w:
  jsr wait_frame
  jsr read_pad
  lda pad_new
  and #BTN_START
  beq @w
  jmp title

; ======================================================= new game
new_game:
  ldx #4
  lda #0
@zc:
  sta cash,x
  dex
  bpl @zc
  lda #3
  sta lives
  lda #0
  sta r_leg
  sta jobs
  sta level
  lda #0
  sta heat
  sta cop_on
  sta msg_t
  sta burst_t
  lda #4
  sta scr
  jsr spawn_centre
  lda #2
  sta dir
  jsr new_sneeze
  jsr pick_mission
  jsr load_screen
  lda #ST_PLAY
  sta state
  jmp main_loop

spawn_centre:
  lda #128
  sta pxh
  lda #136
  sta pyh
  lda #0
  sta pxl
  sta pyl
  sta spd
  rts

new_sneeze:            ; next sneeze in 15-30 s
  jsr rand
  and #$03
  clc
  adc #4
  sta sneeze_t+1       ; x 256 frames (~4.3 s each)
  lda #0
  sta sneeze_t
  rts

pick_mission:
@again:
  jsr rand
  and #$0F
  cmp #9
  bcs @again
  cmp #1
  beq @again
  cmp #5
  beq @again
  cmp #3                ; skate laps taken out
  beq @again
  cmp scr
  beq @again
  cmp mission
  beq @again
  sta mission
  sta mtxt
  lda #0
  sta cargo
  sta cp_idx
  lda mission
  ; time = 20 + 12 * screens apart
  tax
  lda scr_x,x
  ldy scr
  sec
  sbc scr_x,y
  bpl :+
  eor #$FF
  clc
  adc #1
: sta tmp
  lda scr_y,x
  sec
  sbc scr_y,y
  bpl :+
  eor #$FF
  clc
  adc #1
: clc
  adc tmp
  sta tmp            ; distance 1..4
  lda #30
  ldx tmp
@t:
  clc
  adc #15
  dex
  bne @t
  sec
  sbc level
  sbc level
  cmp #25
  bcs :+
  lda #25
: sta timer_s
  lda #0
  sta timer_f
  lda #1
  sta d_mis
  sta d_time
  jsr calc_hint
  rts

; direction hint from this screen to the job's screen
calc_hint:
  ldx mission
  ldy scr
  lda #0
  sta tmp            ; v: 0 same, 1 north, 2 south
  sta tmp2           ; h: 0 same, 1 east, 2 west
  lda scr_y,x
  cmp scr_y,y
  beq @h
  bcs :+
  lda #1
  sta tmp
  jmp @h
: lda #2
  sta tmp
@h:
  lda scr_x,x
  cmp scr_x,y
  beq @d
  bcc :+
  lda #1
  sta tmp2
  jmp @d
: lda #2
  sta tmp2
@d:
  lda tmp
  asl a
  clc
  adc tmp
  clc
  adc tmp2
  tax
  lda hint_dir,x
  sta hint
  cmp #H_HERE
  bne :+
  ldx mtxt
  cpx #11
  bcs :+
  lda cp_count,x
  beq :+
  lda #H_FOLOW
  sta hint
:
  lda msg_t
  bne :+
  lda #1
  sta d_hint
: rts

show_msg:              ; A = message number, shown for 1.5 s on the hint line
  sta cur_msg
  lda #90
  sta msg_t
  lda #1
  sta d_hint
  rts

; ======================================================= screen loading
load_screen:
  jsr ppu_off
  jsr hide_all
  ; copy map to RAM
  ldx scr
  lda map_lo,x
  sta ptr
  lda map_hi,x
  sta ptr+1
  ldy #0
@cp:
  lda (ptr),y
  sta map,y
  iny
  cpy #208
  bne @cp
  ; HUD rows 0-3
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
@hud:
  lda hud_tmpl,x
  sta PPUDATA
  inx
  cpx #128
  bne @hud
  ; map rows: 13 metatile rows, each two tile rows
  lda #0
  sta tmp             ; metatile row
@row:
  lda tmp
  asl a
  asl a
  asl a
  asl a
  sta tmp2            ; index of first metatile in row
  ; top tile row
  ldy #0
@top:
  tya
  clc
  adc tmp2
  tax
  lda map,x
  jsr tile_gfx
  sta PPUDATA
  clc
  adc #1
  sta PPUDATA
  iny
  cpy #16
  bne @top
  ldy #0
@bot:
  tya
  clc
  adc tmp2
  tax
  lda map,x
  jsr tile_gfx
  clc
  adc #2
  sta PPUDATA
  clc
  adc #1
  sta PPUDATA
  iny
  cpy #16
  bne @bot
  inc tmp
  lda tmp
  cmp #13
  bne @row
  ; attributes: row 0 is HUD (palette 3)
  ldx #63
  lda #0
@za:
  sta attr,x
  dex
  bpl @za
  ldx #7
  lda #$FF
@ha:
  sta attr,x
  dex
  bpl @ha
  lda #0
  sta tmp              ; metatile index 0..207
@at:
  ldx tmp
  lda map,x
  tax
  lda mt_pal,x
  sta tmp2             ; palette 0-3
  lda tmp
  and #$0F
  sta tmp3             ; column
  lda tmp
  lsr a
  lsr a
  lsr a
  lsr a                ; row m
  pha
  and #1
  asl a
  asl a                ; 4 if bottom half
  sta ctile
  lda tmp3
  and #1
  asl a                ; 2 if right half
  ora ctile
  tay                  ; shift amount
  lda tmp2
@sh:
  cpy #0
  beq @shd
  asl a
  dey
  jmp @sh
@shd:
  sta ctile
  pla                  ; row m
  lsr a                ; m/2
  clc
  adc #1
  asl a
  asl a
  asl a                ; (1+m/2)*8
  sta cx
  lda tmp3
  lsr a
  clc
  adc cx
  tax
  lda attr,x
  ora ctile
  sta attr,x
  inc tmp
  lda tmp
  cmp #208
  bne @at
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  lda #$1A
  ldx scr
  cpx #8
  bne :+
  lda #$30               ; the slope is snowy
: sta PPUDATA
  lda #$23
  sta PPUADDR
  lda #$C0
  sta PPUADDR
  ldx #0
@wa:
  lda attr,x
  sta PPUDATA
  inx
  cpx #64
  bne @wa
  ; HUD values written straight away
  jsr calc_hint
  jsr hud_now
  lda #0
  sta qn
  lda #200
  sta cop_dly
  lda #0
  sta cop_on
  jsr calc_hint
  jsr extras_init
  jsr ppu_on
  rts

tile_gfx:              ; A = metatile type -> first CHR tile (job pads show this screen's job)
  cmp #T_PAD
  beq :+
  tax
  lda mt_base,x
  rts
: ldx scr
  lda pad_gfx,x
  rts

hud_now:               ; HUD values while the screen is off
  ldx #0
@c:
  txa
  clc
  adc #6
  sta cx
  lda #1
  sta cy
  lda cash,x
  ora #$10
  sta ctile
  jsr put_now
  inx
  cpx #5
  bne @c
  lda #29
  sta cx
  lda lives
  ora #$10
  sta ctile
  jsr put_now
  ldx #0
@h:
  txa
  clc
  adc #18
  sta cx
  lda #$02
  cpx heat
  bcs :+
  lda #$3A
: sta ctile
  jsr put_now
  inx
  cpx #5
  bne @h
  ; mission text
  lda mtxt
  jsr mission_ptr
  ldy #0
@m:
  tya
  clc
  adc #1
  sta cx
  lda #2
  sta cy
  lda (ptr),y
  sta ctile
  tya
  pha
  jsr put_now
  pla
  tay
  iny
  cpy #20
  bne @m
  ; hint
  lda hint
  jsr hint_ptr
  ldy #0
@hi:
  tya
  clc
  adc #1
  sta cx
  lda #3
  sta cy
  lda (ptr),y
  sta ctile
  tya
  pha
  jsr put_now
  pla
  tay
  iny
  cpy #14
  bne @hi
  jsr time_digits
  lda #27
  sta cx
  lda #2
  sta cy
  lda tmp
  ora #$10
  sta ctile
  jsr put_now
  inc cx
  lda tmp2
  ora #$10
  sta ctile
  jsr put_now
  lda #0
  sta d_mis
  sta d_hint
  sta d_cash
  sta d_time
  sta d_heat
  sta d_lives
  rts

mission_ptr:           ; A = mission -> ptr = text (20 chars)
  tax
  lda mis_lo,x
  sta ptr
  lda mis_hi,x
  sta ptr+1
  rts

hint_ptr:              ; A = hint number -> ptr (14 chars)
  sta tmp
  lda #<hint_txt
  sta ptr
  lda #>hint_txt
  sta ptr+1
  ldx tmp
  beq @d
@l:
  lda ptr
  clc
  adc #14
  sta ptr
  bcc :+
  inc ptr+1
: dex
  bne @l
@d:
  rts

time_digits:           ; timer_s -> tmp (tens), tmp2 (units)
  lda timer_s
  ldx #0
@l:
  cmp #10
  bcc @d
  sbc #10
  inx
  jmp @l
@d:
  sta tmp2
  stx tmp
  rts

; ======================================================= main loop
main_loop:
  jsr wait_frame
  jsr read_pad
  lda state
  cmp #ST_PLAY
  bne :+
  jsr do_play
  jmp @hud
: cmp #ST_BUST
  bne :+
  jsr do_bust
  jmp @hud
: cmp #ST_PAUSE
  bne @hud
  lda pad_new
  and #BTN_START
  beq @hud
  lda #ST_PLAY
  sta state
  lda #1
  sta d_hint
@hud:
  jsr flush_hud
  jsr sound_tick
  jsr music_select
  jmp main_loop

do_bust:
  lda #0
  sta spd
  dec stimer
  bne @x
  lda lives
  bne :+
  jmp game_over
: lda bust_why
  beq @wasbust
  jsr pick_mission       ; too late: new job
@wasbust:
  lda #ST_PLAY
  sta state
  lda #0
  sta msg_t
  lda #1
  sta d_hint
  lda bust_why
  bne @x
  jsr spawn_centre
@x:
  jsr draw_sprites
  rts

; ======================================================= play
do_play:
  lda pad_new
  and #BTN_START
  beq :+
  lda #ST_PAUSE
  sta state
  lda #H_PAUSE
  jsr queue_hint_num
  rts
: jsr timers
  lda state
  cmp #ST_PLAY
  beq :+
  rts
: jsr steer
  jsr move_van
  jsr edges
  jsr tile_events
  jsr cop_update
  jsr extras_update
  jsr draw_sprites
  rts

timers:
  ; message line
  lda msg_t
  beq @m0
  dec msg_t
  bne @m0
  lda #1
  sta d_hint
@m0:
  lda bump_cd
  beq :+
  dec bump_cd
: lda burst_t
  beq :+
  dec burst_t
: ; job clock
  inc timer_f
  lda timer_f
  cmp #60
  bcc @hd
  lda #0
  sta timer_f
  lda #1
  sta d_time
  dec timer_s
  bne @hd
  ; out of time
  lda #1
  sta bust_why
  jmp lose_life
@hd:
  ; heat cools every ~5 s
  lda heat
  beq @sn
  inc heat_t
  bne @sn
  inc heat_t+1
  lda heat_t+1
  cmp #1
  bcc @sn
  lda #0
  sta heat_t+1
  dec heat
  lda #1
  sta d_heat
  lda heat
  cmp #2
  bcs @sn
  lda #0
  sta cop_on
@sn:
  rts                    ; sneezes removed
  ; sneezes
  lda sneeze_n
  beq :+
  dec sneeze_n
  lda #%00010100         ; eyes shut: background off, sprites on
  ldx sneeze_n
  bne @eyes
  jsr bg_colour          ; eyes open again
  lda #%00011110
@eyes:
  sta mask_v
  rts
: lda sneeze_t
  bne @dec
  lda sneeze_t+1
  bne @dec
  ; ACHOO!
  jsr new_sneeze
  lda #45
  sta sneeze_n
  jsr rand
  and #7
  sta sneeze_d
  lda #H_ACHOO
  jsr show_msg
  lda #$3F               ; eyes shut: everything goes black
  sta qhi
  lda #$00
  sta qlo
  lda #$0F
  jsr queue_raw
  jsr snd_achoo
  rts
@dec:
  lda sneeze_t
  bne :+
  dec sneeze_t+1
: dec sneeze_t
  rts

bg_colour:             ; put the normal backdrop back (snow on the slope)
  lda #$3F
  sta qhi
  lda #$00
  sta qlo
  lda #$1A
  ldx scr
  cpx #8
  bne :+
  lda #$30
: jmp queue_raw

lose_life:
  dec lives
  lda #1
  sta d_lives
  lda #0
  sta heat
  sta cop_on
  lda #1
  sta d_heat
  lda #120
  sta stimer
  lda #ST_BUST
  sta state
  lda bust_why
  beq :+
  lda #H_LATE
  jmp @m
: lda #H_BUST
@m:
  jsr show_msg
  lda #250
  sta msg_t
  jsr snd_bust
  rts

; read the D-pad: direction + speed
steer:
  jmp @normal
  lda sneeze_d          ; sneezing: van lurches off on its own
  sta dir
  lda #5
  cmp spd
  bcc :+
  sta spd
: rts
@normal:
  lda pad
  and #$0F
  tax
  lda pad_dir,x
  bmi @coast
  sta dir
  ; max speed: 6 on road, 9 with A (boost), 3 on grass
  jsr under_van
  ldy #6
  cmp #0
  bne :+
  ldy #3
: lda pad
  and #BTN_A
  beq :+
  cpy #6
  bne :+
  ldy #9
: sty tmp
  lda spd
  cmp tmp
  bcc @accel
  beq @x
  dec spd               ; slow down to the limit (e.g. onto grass)
  rts
@accel:
  inc acc_t
  lda acc_t
  cmp #3
  bcc @x
  lda #0
  sta acc_t
  inc spd
@x:
  rts
@coast:
  lda spd
  beq @x
  inc acc_t
  lda acc_t
  cmp #2
  bcc @x
  lda #0
  sta acc_t
  dec spd
  rts

; tile type under the van's centre -> A
under_van:
  lda pxh
  sta bx
  lda pyh
  sta by
  jmp tile_at

; tile at (bx, by) -> A (outside the map counts as road)
tile_at:
  lda by
  cmp #32
  bcc @road
  sec
  sbc #32
  lsr a
  lsr a
  lsr a
  lsr a
  cmp #13
  bcs @road
  asl a
  asl a
  asl a
  asl a
  sta tmp3
  lda bx
  lsr a
  lsr a
  lsr a
  lsr a
  ora tmp3
  tax
  lda map,x
  rts
@road:
  ldx #0
  lda #T_ROAD
  rts

; is the 10x10 box round (nxh, by) hitting anything solid? carry set = blocked
box_hit:
  lda nxh
  sec
  sbc #5
  bcs :+
  lda #0
: sta tmp2             ; left
  lda by
  pha
  sec
  sbc #5
  bcs :+
  lda #0
: sta by
  jsr corner_pair
  bcs @hit
  pla
  pha
  clc
  adc #4
  bcc :+
  lda #255
: sta by
  jsr corner_pair
  bcs @hit
  pla
  sta by
  clc
  rts
@hit:
  pla
  sta by
  sec
  rts

corner_pair:           ; tests (tmp2, by) and (tmp2+9, by)
  lda tmp2
  sta bx
  jsr tile_at
  tax
  lda mt_solid,x
  bne @s
  lda tmp2
  clc
  adc #9
  bcc :+
  lda #255
: sta bx
  jsr tile_at
  tax
  lda mt_solid,x
  bne @s
  clc
  rts
@s:
  sec
  rts

; move the van by its speed in its direction, x then y, stopping at solids
move_van:
  lda spd
  bne :+
  rts
: lda dir
  asl a
  asl a
  asl a
  sta tmp
  lda dir
  asl a
  clc
  adc tmp
  clc
  adc spd
  tay                   ; dir*10 + spd
  ; x
  lda pxl
  clc
  adc vx_lo,y
  sta nxl
  lda pxh
  adc vx_hi,y
  sta nxh
  lda pyh
  sta by
  tya
  pha
  jsr box_hit
  pla
  tay
  bcs @bx
  lda nxl
  sta pxl
  lda nxh
  sta pxh
  jmp @y
@bx:
  jsr bumped
@y:
  lda pyl
  clc
  adc vy_lo,y
  sta tmp
  lda pyh
  adc vy_hi,y
  sta by
  lda pxh
  sta nxh
  lda tmp
  pha
  jsr box_hit
  pla
  bcs @by
  sta pyl
  lda by
  sta pyh
  rts
@by:
  jsr bumped
  rts

bumped:
  ; garage bay on screen 4: touching the sides means start again
  lda mtxt
  cmp #4
  bne @ng
  lda scr
  cmp #4
  bne @ng
  lda pxh
  cmp #160
  bcc @ng
  cmp #224
  bcs @ng
  lda pyh
  cmp #92
  bcc @ng
  cmp #141
  bcs @ng
  lda #192
  sta pxh
  lda #154
  sta pyh
  lda #0
  sta spd
  sta park_t
  lda #6
  sta dir
  jsr snd_bump
  lda #H_TRY
  jmp show_msg
@ng:
  lda spd
  cmp #4
  bcc @soft
  lda bump_cd
  bne @soft
  lda #240
  sta bump_cd
  lda msg_t
  bne @soft
  lda #H_UNCAL           ; Phil can't tell when things are out of line
  jsr show_msg
  jsr snd_bump
  jsr cargo_bump
@soft:
  lda #0
  sta spd
  rts

; drive off a screen edge onto the next screen
edges:
  ldx scr
  lda pxh
  cmp #4
  bcs @e
  lda scr_x,x
  beq @clampl
  dec scr
  lda #244
  sta pxh
  jmp @new
@clampl:
  lda #4
  sta pxh
  rts
@e:
  cmp #252
  bcc @n
  lda scr_x,x
  cmp #2
  beq @clampr
  inc scr
  lda #12
  sta pxh
  jmp @new
@clampr:
  lda #251
  sta pxh
  rts
@n:
  lda pyh
  cmp #40
  bcs @s
  lda scr_y,x
  beq @clampu
  lda scr
  sec
  sbc #3
  sta scr
  lda #228
  sta pyh
  jmp @new
@clampu:
  lda #40
  sta pyh
  rts
@s:
  cmp #234
  bcc @x
  lda scr_y,x
  cmp #2
  beq @clampd
  lda scr
  clc
  adc #3
  sta scr
  lda #44
  sta pyh
  jmp @new
@clampd:
  lda #233
  sta pyh
@x:
  rts
@new:
  jsr load_screen
  ; landed in something solid? put the van on the road
  lda pxh
  sta nxh
  lda pyh
  sta by
  jsr box_hit
  bcc :+
  jsr spawn_centre
: rts

; lampposts and job pads under the van
tile_events:
  jsr under_van
  cmp #T_LAMP
  bne @pad
  ; SPLAT: lamppost down
  lda #T_ROAD
  sta map,x
  stx tmp
  jsr queue_road_tile
  lda pxh
  sta burst_x
  lda pyh
  sta burst_y
  lda #20
  sta burst_t
  ldx #3
  lda #1
  jsr add_cash          ; +10
  lda heat
  cmp #5
  bcs :+
  inc heat
: lda #0
  sta heat_t
  sta heat_t+1
  lda #1
  sta d_heat
  jsr snd_smash
  lda msg_t
  bne :+
  lda #H_SPLAT
  jsr show_msg
: rts
@pad:
  cmp #T_PAD
  bne @np2
  lda scr
  cmp mission
  bne @np2
  ldx mtxt
  cpx #11
  bcs :+
  lda cp_count,x
  bne @np2            ; checkpoint jobs finish at the last flag, not here
:
  lda spd
  beq @still
  lda #0
  sta park_t
  lda msg_t
  bne @x2
  lda #H_STOP
  jmp show_msg
@still:
  inc park_t
  lda park_t
  cmp #30
  bcs :+
  rts
: lda #0
  sta park_t
  jmp on_arrive
@np2:
  lda #0
  sta park_t
@x2:
  rts

finish_job:
  lda #SONG_JOB
  jsr play_song
  lda mtxt
  sta done_job
  ldx #2
  lda #1
  jsr add_cash          ; +100
  ldx #3
  lda timer_s
  jsr add_cash          ; +10 per second left
  jsr snd_ok
  inc jobs
  jsr pick_mission
  lda jobs
  cmp #3
  bcc @nolv
  lda #0
  sta jobs
  lda level
  cmp #5
  bcs :+
  inc level               ; harder each time, max 5, but the trip always happens
: lda #H_LEVEL
  jsr show_msg
  jsr job_scene_text
  jmp road_stage
@nolv:
  lda #H_DONE
  jsr show_msg
  jmp job_scene
@nopark:
  lda #0
  sta park_t
@x:
  rts

; replace the 4 tiles of metatile tmp with road tiles (via the queue)
queue_road_tile:
  lda tmp
  and #$0F
  asl a
  sta cx
  lda tmp
  lsr a
  lsr a
  lsr a
  lsr a
  asl a
  clc
  adc #4
  sta cy
  lda #$44
  sta ctile
  jsr queue_tile
  inc cx
  lda #$45
  sta ctile
  jsr queue_tile
  dec cx
  inc cy
  lda #$46
  sta ctile
  jsr queue_tile
  inc cx
  lda #$47
  sta ctile
  jmp queue_tile


; ======================================================= job types
on_arrive:
  lda mtxt
  cmp #0
  bne @n0
  jsr climb_game         ; crag: timing game; A = 1 topped out
  bne :+
  lda #11
  sta mtxt
  jsr snd_bust
  jmp fail_job
: lda #0
  sta mtxt
  jmp finish_job
@n0:
  cmp #6
  bne @n6
  lda #1                 ; chips got, now take them to the campsite
  sta cargo
  sta mission
  lda #9
  sta mtxt
  lda #H_CHIPS
  jmp stage_two
@n6:
  cmp #7
  bne @n7
  lda #2                 ; Pip in, now take her climbing
  sta cargo
  lda #0
  sta mission
  lda #10
  sta mtxt
  lda #H_PIPIN
  jmp stage_two
@n7:
  jmp finish_job

stage_two:
  jsr show_msg
  jsr snd_ok
  lda #45
  sec
  sbc level
  sbc level
  sta timer_s
  lda #0
  sta timer_f
  lda #1
  sta d_mis
  sta d_time
  jsr calc_hint
  lda #1
  sta d_hint
  rts

fail_job:                ; fell off: scene, no pay, new job
  lda mtxt
  sta done_job
  jsr pick_mission
  jmp job_scene

; bumping things with chips or Pip on board costs time
cargo_bump:
  lda cargo
  beq @x
  lda timer_s
  cmp #4
  bcc :+
  sec
  sbc #2
  sta timer_s
  lda #1
  sta d_time
: lda cargo
  cmp #1
  bne :+
  lda #H_SPILL
  jmp show_msg
: lda #H_OI
  jmp show_msg
@x:
  rts

; checkpoint jobs: bike trail flags, skate laps, slalom gates
cp_update:
  jmp @go
@xx:
  rts
@go:
  lda scr
  cmp mission
  bne @xx
  ldx mtxt
  cpx #11
  bcs @xx
  lda cp_count,x
  beq @xx
  lda cp_start,x
  clc
  adc cp_idx
  tay
  ; slalom: passing below a gate without touching it is a miss
  cpx #8
  bne @hit
  lda pyh
  sec
  sbc cp_y,y
  bcc @hit               ; still above the gate
  cmp #18
  bcc @hit
  cmp #40
  bcs @hit               ; well below it (came in from the side): not a miss
  lda #H_MISS
  jsr show_msg
  jsr snd_bump
  lda timer_s
  cmp #5
  bcc @next
  sec
  sbc #3
  sta timer_s
  lda #1
  sta d_time
  jmp @next
@hit:
  lda cp_x,y
  sta tmp
  lda pxh
  jsr absdiff
  cmp #12
  bcs @xx
  lda cp_y,y
  sta tmp
  lda pyh
  jsr absdiff
  cmp #12
  bcs @xx
  jsr snd_blip
  lda #H_FLAG
  jsr show_msg
@next:
  inc cp_idx
  lda cp_idx
  cmp #1
  bne :+
  lda timer_s              ; reached the start: extra time for the flags
  clc
  adc #30
  sta timer_s
  lda #1
  sta d_time
:
  ldx mtxt
  lda cp_idx
  cmp cp_count,x
  bcc @x
  jmp finish_job
@x:
  rts

snd_blip:
  lda #%10011111
  sta $4000
  lda #%00001000
  sta $4001
  lda #$50
  sta $4002
  lda #%00010000
  sta $4003
  rts

; ---------------------------------------- crag: press A while the star is in the box, 5 holds; 3 slips and you fall
clear_black:
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
  ldy #4
  lda #$02
@cl:
  sta PPUDATA
  inx
  bne @cl
  dey
  bne @cl
  lda #$23
  sta PPUADDR
  lda #$C0
  sta PPUADDR
  ldx #64
  lda #$FF
@ca:
  sta PPUDATA
  dex
  bne @ca
  rts

climb_game:
  jsr ppu_off
  jsr hide_all
  jsr clear_black
  lda #<str_c1
  ldy #>str_c1
  jsr put_string
  lda #<str_c2
  ldy #>str_c2
  jsr put_string
  lda #<str_c5
  ldy #>str_c5
  jsr put_string
  lda #<str_c3
  ldy #>str_c3
  jsr put_string
  lda #<str_c4
  ldy #>str_c4
  jsr put_string
  lda #0
  sta holds
  sta slips
  jsr new_zone
  lda #14
  sta cy
  ldx #6
@b:
  stx cx
  lda #$3D
  cpx zone
  bcc :+
  txa
  sec
  sbc zone
  cmp #4
  lda #$3D
  bcs :+
  lda #$3C
: sta ctile
  jsr put_now
  ldx cx
  inx
  cpx #26
  bne @b
  jsr climb_digits_now
  lda #48
  sta mkx
  lda #1
  sta mkd
  jsr ppu_on
@loop:
  jsr wait_frame
  jsr read_pad
  lda level
  lsr a
  clc
  adc #2
  sta tmp
  lda mkd
  bne @right
  lda mkx
  sec
  sbc tmp
  sta mkx
  cmp #50
  bcs @drawm
  lda #1
  sta mkd
  jmp @drawm
@right:
  lda mkx
  clc
  adc tmp
  sta mkx
  cmp #200
  bcc @drawm
  lda #0
  sta mkd
@drawm:
  lda #102
  sta OAM
  lda #24
  sta OAM+1
  lda #1
  sta OAM+2
  lda mkx
  sta OAM+3
  lda pad_new
  and #BTN_A
  bne :+
  jmp @loop
: lda zone
  asl a
  asl a
  asl a
  sta tmp
  lda mkx
  clc
  adc #4
  sec
  sbc tmp
  cmp #32
  bcs @slip
  inc holds
  jsr snd_blip
  lda zone
  sta tmp2
  jsr new_zone
  ldx #0
@er:
  txa
  clc
  adc tmp2
  sta cx
  lda #14
  sta cy
  lda #$3D
  sta ctile
  txa
  pha
  jsr queue_tile
  pla
  tax
  inx
  cpx #4
  bne @er
  ldx #0
@dr:
  txa
  clc
  adc zone
  sta cx
  lda #14
  sta cy
  lda #$3C
  sta ctile
  txa
  pha
  jsr queue_tile
  pla
  tax
  inx
  cpx #4
  bne @dr
  jsr climb_digits_q
  lda holds
  cmp #5
  bcs :+
  jmp @loop
: lda #1
  jmp @end
@slip:
  inc slips
  jsr snd_bump
  jsr climb_digits_q
  lda slips
  cmp #3
  bcs :+
  jmp @loop
: lda #0
@end:
  pha
  ldx #40
: jsr wait_frame
  dex
  bne :-
  pla
  rts

new_zone:              ; box at a random column 6..21
: jsr rand
  and #$0F
  clc
  adc #6
  cmp zone
  beq :-
  sta zone
  rts

climb_digits_now:
  lda #18
  sta cy
  lda #16
  sta cx
  lda holds
  ora #$10
  sta ctile
  jsr put_now
  lda #20
  sta cy
  lda #16
  sta cx
  lda slips
  ora #$10
  sta ctile
  jmp put_now

climb_digits_q:
  lda #18
  sta cy
  lda #16
  sta cx
  lda holds
  ora #$10
  sta ctile
  jsr queue_tile
  lda #20
  sta cy
  lda #16
  sta cx
  lda slips
  ora #$10
  sta ctile
  jmp queue_tile

; ======================================================= job scene
; black screen with what happened on the job, then back to driving
job_scene_text:
  jsr ppu_off
  jsr hide_all
  jsr clear_black
  jmp @drawn
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
  ldy #4
  lda #$02
@cl:
  sta PPUDATA
  inx
  bne @cl
  dey
  bne @cl
  lda #$23
  sta PPUADDR
  lda #$C0
  sta PPUADDR
  ldx #64
  lda #$FF
@ca:
  sta PPUDATA
  dex
  bne @ca
@drawn:
  ; the job's picture, big-ish: its 4 tiles in the middle
  ldx done_job
  lda pad_gfx,x
  sta tmp
  lda #8
  sta cy
  lda #15
  sta cx
  lda tmp
  sta ctile
  jsr put_now
  inc cx
  inc ctile
  lda ctile
  jsr put_now
  lda #9
  sta cy
  lda #15
  sta cx
  lda tmp
  clc
  adc #2
  sta ctile
  jsr put_now
  inc cx
  inc ctile
  jsr put_now
  ldx done_job
  lda title_lo,x
  ldy title_hi,x
  jsr put_string
  ldx done_job
  lda scene1_lo,x
  ldy scene1_hi,x
  jsr put_string
  ldx done_job
  lda scene2_lo,x
  ldy scene2_hi,x
  jsr put_string
  ; cash
  lda #<str_scash
  ldy #>str_scash
  jsr put_string
  lda #20
  sta cy
  ldx #0
@n:
  txa
  clc
  adc #16
  sta cx
  lda cash,x
  ora #$10
  sta ctile
  jsr put_now
  inx
  cpx #5
  bne @n
  jsr ppu_on
  ldx #150
@w:
  jsr wait_frame
  jsr read_pad
  lda pad_new
  and #(BTN_A|BTN_START)
  bne @go
  dex
  bne @w
@go:
  lda #0
  sta msg_t
  rts

job_scene:
  jsr job_scene_text
  jmp load_screen

; ======================================================= police
cop_update:
  lda heat
  cmp #2
  bcs :+
  lda #0
  sta cop_on
  rts
: lda cop_on
  bne @chase
  lda cop_dly
  beq @spawn
  dec cop_dly
  rts
@spawn:
  ; pick the edge entry furthest from the van that isn't blocked
  lda #0
  sta tmp3              ; best score
  lda #$FF
  sta mattr             ; best index
  ldx #0
@cand:
  stx moam
  lda cop_sx,x
  sta nxh
  lda cop_sy,x
  sta by
  jsr box_hit
  ldx moam
  bcs @next
  lda cop_sx,x
  sec
  sbc pxh
  bcs :+
  eor #$FF
  adc #1
: lsr a
  sta tmp
  lda cop_sy,x
  sec
  sbc pyh
  bcs :+
  eor #$FF
  adc #1
: lsr a
  clc
  adc tmp
  cmp tmp3
  bcc @next
  sta tmp3
  stx mattr
@next:
  inx
  cpx #4
  bne @cand
  ldx mattr
  bmi @none
  lda cop_sx,x
  sta cxh
  lda cop_sy,x
  sta cyh
  lda #0
  sta cxl
  sta cyl
  lda #1
  sta cop_on
@none:
  lda #60
  sta cop_dly
  rts
@chase:
  ; direction towards the van (dead zone of 3 px)
  lda #0
  sta tmp               ; h: 0 none, 1 right, 2 left
  sta tmp2              ; v: 0 none, 1 down, 2 up
  lda pxh
  sec
  sbc cxh
  bcc @left
  cmp #3
  bcc @vv
  lda #1
  sta tmp
  jmp @vv
@left:
  cmp #$FD
  bcs @vv
  lda #2
  sta tmp
@vv:
  lda pyh
  sec
  sbc cyh
  bcc @up
  cmp #3
  bcc @dd
  lda #1
  sta tmp2
  jmp @dd
@up:
  cmp #$FD
  bcs @dd
  lda #2
  sta tmp2
@dd:
  lda tmp2
  asl a
  clc
  adc tmp2
  clc
  adc tmp
  tax
  lda cop_dir_tab,x
  bmi @caught
  sta cdir
  ; speed level = heat + 2
  lda cdir
  asl a
  asl a
  asl a
  sta tmp
  lda cdir
  asl a
  clc
  adc tmp
  sta tmp2
  lda level
  lsr a
  clc
  adc heat
  adc #1
  cmp #7
  bcc :+
  lda #6
: clc
  adc tmp2
  tay
  ; x move
  lda cxl
  clc
  adc vx_lo,y
  sta nxl
  lda cxh
  adc vx_hi,y
  sta nxh
  lda cyh
  sta by
  tya
  pha
  jsr box_hit
  pla
  tay
  bcs :+
  lda nxl
  sta cxl
  lda nxh
  sta cxh
: lda cyl
  clc
  adc vy_lo,y
  sta tmp
  lda cyh
  adc vy_hi,y
  sta by
  lda cxh
  sta nxh
  lda tmp
  pha
  jsr box_hit
  pla
  bcs @caught
  sta cyl
  lda by
  sta cyh
@caught:
  ; close enough to nick him?
  lda pxh
  sec
  sbc cxh
  bcs :+
  eor #$FF
  adc #1
: cmp #8
  bcs @free
  lda pyh
  sec
  sbc cyh
  bcs :+
  eor #$FF
  adc #1
: cmp #8
  bcs @free
  lda #0
  sta bust_why
  jmp lose_life
@free:
  ; flash the light bar
  lda frame
  and #7
  bne @x
  lda #$3F
  sta qhi
  lda #$17
  sta qlo
  lda frame
  and #8
  beq :+
  lda #$12
  jmp queue_raw
: lda #$16
  jmp queue_raw
@x:
  rts


; ======================================================= extras: cash bag, sheep, traffic
; random road tile -> bx, by (pixel centre)
rand_road:
  jsr rand
  and #$0F
  sta tmp
  jsr rand
  and #$0F
  cmp #13
  bcs rand_road
  asl a
  asl a
  asl a
  asl a
  ora tmp
  tax
  lda map,x
  cmp #T_ROAD
  bne rand_road
  txa
  and #$0F
  asl a
  asl a
  asl a
  asl a
  ora #8
  sta bx
  txa
  and #$F0
  clc
  adc #40
  sta by
  rts

rand_grass:
  jsr rand
  and #$0F
  sta tmp
  jsr rand
  and #$0F
  cmp #12
  bcs rand_grass
  cmp #1
  bcc rand_grass
  asl a
  asl a
  asl a
  asl a
  ora tmp
  tax
  lda map,x
  bne rand_grass         ; 0 = grass
  txa
  and #$0F
  asl a
  asl a
  asl a
  asl a
  ora #8
  sta bx
  txa
  and #$F0
  clc
  adc #40
  sta by
  rts

extras_init:
  jsr rand_road
  lda bx
  sta coinx
  lda by
  sta coiny
  lda #1
  sta coin_on
  jsr rand_grass
  lda bx
  sta shx
  lda by
  sta shy
  lda #0
  sta shdir
  sta sh_t
  sta hit_cd
  ; traffic starts on the far side from the van, heading away
  lda pxh
  cmp #128
  bcs :+
  lda #220
  sta carx
  lda #1
  sta cardir
  jmp @cd
: lda #36
  sta carx
  lda #$FF
  sta cardir
@cd:
  lda #90
  sta hit_cd
  rts

; |A - tmp| -> A
absdiff:
  sec
  sbc tmp
  bcs :+
  eor #$FF
  adc #1
: rts

extras_update:
  jsr cp_update
  lda state
  cmp #ST_PLAY
  beq :+
  rts
:
  lda hit_cd
  beq :+
  dec hit_cd
: ; ---- cash bag
  lda coin_on
  bne @coin
  dec coin_t
  bne @sheep
  jsr rand_road
  lda bx
  sta coinx
  lda by
  sta coiny
  lda #1
  sta coin_on
  jmp @sheep
@coin:
  lda coinx
  sta tmp
  lda pxh
  jsr absdiff
  cmp #10
  bcs @sheep
  lda coiny
  sta tmp
  lda pyh
  jsr absdiff
  cmp #10
  bcs @sheep
  lda #0
  sta coin_on
  lda #240
  sta coin_t
  ldx #3
  lda #5
  jsr add_cash          ; +50
  jsr snd_ok
  lda #H_CASH
  jsr show_msg
@sheep:
  ; new idea every ~1 s
  inc sh_t
  lda sh_t
  and #63
  bne @smove
  jsr rand
  and #$0F
  sta shdir             ; 0-7 walk, 8-15 stand and graze
@smove:
  lda frame
  and #1
  bne @shit
  lda shdir
  cmp #8
  bcs @shit
  tax
  lda shx
  clc
  adc dir_dx,x
  sta bx
  lda shy
  clc
  adc dir_dy,x
  sta by
  ; keep on screen
  lda bx
  cmp #12
  bcc @sblock
  cmp #244
  bcs @sblock
  lda by
  cmp #44
  bcc @sblock
  cmp #228
  bcs @sblock
  lda bx
  pha
  lda by
  pha
  jsr tile_at
  tax
  pla
  sta by
  pla
  sta bx
  lda mt_solid,x
  bne @sblock
  lda bx
  sta shx
  lda by
  sta shy
  jmp @shit
@sblock:
  lda #8
  sta shdir
@shit:
  ; van hits sheep
  lda hit_cd
  bne @car
  lda shx
  sta tmp
  lda pxh
  jsr absdiff
  cmp #11
  bcs @car
  lda shy
  sta tmp
  lda pyh
  jsr absdiff
  cmp #11
  bcs @car
  lda #0
  sta spd
  lda #90
  sta hit_cd
  ; sheep bolts away from the van
  lda pxh
  cmp shx
  bcc :+
  lda #6
  jmp :++
: lda #2
: sta shdir
  lda #0
  sta sh_t
  jsr snd_bump
  lda #H_BAA
  jsr show_msg
  jsr cargo_bump
@car:
  ; traffic drives along the main east-west road
  lda carx
  clc
  adc cardir
  adc cardir
  sta carx
  cmp #22
  bcs :+
  lda #1
  sta cardir
: lda carx
  cmp #234
  bcc :+
  lda #$FF
  sta cardir
: lda hit_cd
  bne @x
  lda carx
  sta tmp
  lda pxh
  jsr absdiff
  cmp #13
  bcs @x
  lda #136
  sta tmp
  lda pyh
  jsr absdiff
  cmp #11
  bcs @x
  lda spd
  bne @pen
  lda cardir               ; van is parked: the car turns round instead
  eor #$FE
  sta cardir
  lda #60
  sta hit_cd
  jmp @x
@pen:
  lda #0
  sta spd
  lda #120
  sta hit_cd
  lda timer_s
  cmp #4
  bcc :+
  sec
  sbc #3
  sta timer_s
  lda #1
  sta d_time
: jsr snd_bump
  lda #H_WATCH
  jsr show_msg
  jsr cargo_bump
@x:
  rts

draw_extras:
  ; traffic car (yellow), OAM 36
  lda carx
  sec
  sbc #8
  sta mx
  lda #127
  sta my
  ldx #2                 ; facing east
  lda cardir
  bpl :+
  ldx #6
: lda img_tab,x
  asl a
  asl a
  sta mbase
  lda flip_tab,x
  ora #3
  sta mattr
  lda #36
  sta moam
  jsr draw_meta
  ; sheep, OAM 52
  lda shx
  sec
  sbc #8
  sta mx
  lda shy
  sec
  sbc #9
  sta my
  lda #25
  sta mbase
  lda #2
  ldx shdir
  cpx #6
  bne :+
  ora #$40
: cpx #5
  bne :+
  ora #$40
: cpx #7
  bne :+
  ora #$40
: sta mattr
  lda #52
  sta moam
  jsr draw_meta
  ; cash bag, OAM 68
  lda coin_on
  beq @nocoin
  lda coiny
  sec
  sbc #5
  sta OAM+68
  lda #29
  sta OAM+69
  lda #3
  sta OAM+70
  lda coinx
  sec
  sbc #4
  sta OAM+71
  jmp draw_flag
@nocoin:
  lda #$FF
  sta OAM+68
draw_flag:
  lda #$FF
  sta OAM+72
  lda scr
  cmp mission
  bne @nf
  ldx mtxt
  cpx #11
  bcs @nf
  lda cp_count,x
  beq @nf
  lda cp_start,x
  clc
  adc cp_idx
  tay
  lda cp_y,y
  sec
  sbc #5
  sta OAM+72
  lda #30
  sta OAM+73
  lda #0
  sta OAM+74
  lda frame                ; blink so it stands out
  and #8
  beq :+
  lda #$FF
  sta OAM+72
:
  lda cp_x,y
  sec
  sbc #4
  sta OAM+75
@nf:
  rts

; ======================================================= sprites
draw_sprites:
  ; van
  lda pxh
  sec
  sbc #8
  sta mx
  lda pyh
  sec
  sbc #9
  sta my
  ldx dir
  lda img_tab,x
  asl a
  asl a
  sta mbase
  lda flip_tab,x
  sta mattr
  lda #0
  sta moam
  jsr draw_meta
  ; police car
  lda cop_on
  beq @nocop
  lda cxh
  sec
  sbc #8
  sta mx
  lda cyh
  sec
  sbc #9
  sta my
  ldx cdir
  lda img_tab,x
  asl a
  asl a
  clc
  adc #12
  sta mbase
  lda flip_tab,x
  ora #1
  sta mattr
  lda #16
  sta moam
  jsr draw_meta
  jmp @burst
@nocop:
  ldx #16
  lda #$FF
: sta OAM,x
  inx
  cpx #32
  bne :-
@burst:
  lda burst_t
  beq @nob
  lda burst_y
  sec
  sbc #5
  sta OAM+32
  lda #24
  sta OAM+33
  lda #0
  sta OAM+34
  lda burst_x
  sec
  sbc #4
  sta OAM+35
  jmp draw_extras
@nob:
  lda #$FF
  sta OAM+32
  jmp draw_extras

; 16x16 sprite at (mx,my), tiles mbase..+3, attributes mattr (flip bits move the tiles round)
draw_meta:
  ldx moam
  ldy #0
@l:
  ; y
  lda my
  cpy #2
  bcc :+
  clc
  adc #8
: sta OAM,x
  ; tile: base + (col ^ hflip) + (row ^ vflip)*2
  tya
  and #1
  sta tmp
  lda mattr
  and #$40
  beq :+
  lda tmp
  eor #1
  sta tmp
: tya
  lsr a
  sta tmp2
  lda mattr
  and #$80
  beq :+
  lda tmp2
  eor #1
  sta tmp2
: lda tmp2
  asl a
  clc
  adc tmp
  clc
  adc mbase
  sta OAM+1,x
  lda mattr
  sta OAM+2,x
  lda mx
  sta tmp
  tya
  and #1
  beq :+
  lda tmp
  clc
  adc #8
  sta tmp
: lda tmp
  sta OAM+3,x
  inx
  inx
  inx
  inx
  iny
  cpy #4
  bne @l
  rts

hide_all:
  ldx #0
  lda #$FF
@l:
  sta OAM,x
  inx
  bne @l
  rts

; ======================================================= HUD (a bit per frame)
flush_hud:
  lda d_mis
  beq @hint
  lda qn
  bne @hint
  lda #0
  sta d_mis
  lda mtxt
  jsr mission_ptr
  ldy #0
@m:
  tya
  clc
  adc #1
  sta cx
  lda #2
  sta cy
  lda (ptr),y
  sta ctile
  tya
  pha
  jsr queue_tile
  pla
  tay
  iny
  cpy #20
  bne @m
  rts
@hint:
  lda d_hint
  beq @small
  lda qn
  cmp #40
  bcs @small
  lda #0
  sta d_hint
  lda msg_t
  beq :+
  lda cur_msg
  jmp queue_hint_num
: lda state
  cmp #ST_PLAY
  bne @small
  lda hint
  jmp queue_hint_num
@small:
  lda d_cash
  beq @t
  lda #0
  sta d_cash
  ldx #0
@c:
  txa
  clc
  adc #6
  sta cx
  lda #1
  sta cy
  lda cash,x
  ora #$10
  sta ctile
  txa
  pha
  jsr queue_tile
  pla
  tax
  inx
  cpx #5
  bne @c
@t:
  lda d_time
  beq @h
  lda #0
  sta d_time
  jsr time_digits
  lda #27
  sta cx
  lda #2
  sta cy
  lda tmp
  ora #$10
  sta ctile
  jsr queue_tile
  inc cx
  lda tmp2
  ora #$10
  sta ctile
  jsr queue_tile
@h:
  lda d_heat
  beq @lv
  lda #0
  sta d_heat
  ldx #0
@hh:
  txa
  clc
  adc #18
  sta cx
  lda #1
  sta cy
  lda #$02
  cpx heat
  bcs :+
  lda #$3A
: sta ctile
  txa
  pha
  jsr queue_tile
  pla
  tax
  inx
  cpx #5
  bne @hh
@lv:
  lda d_lives
  beq @x
  lda #0
  sta d_lives
  lda #29
  sta cx
  lda #1
  sta cy
  lda lives
  ora #$10
  sta ctile
  jsr queue_tile
@x:
  rts

queue_hint_num:        ; A = string number -> queue onto row 3
  jsr hint_ptr
  ldy #0
@l:
  tya
  clc
  adc #1
  sta cx
  lda #3
  sta cy
  lda (ptr),y
  sta ctile
  tya
  pha
  jsr queue_tile
  pla
  tay
  iny
  cpy #14
  bne @l
  rts

add_cash:              ; add A to digit X (0 = ten-thousands ... 4 = units)
  sta tmp
@rep:
  lda tmp
  beq @done
  dec tmp
  txa
  pha
@inc:
  inc cash,x
  lda cash,x
  cmp #10
  bne @ok
  lda #0
  sta cash,x
  dex
  bpl @inc
@ok:
  pla
  tax
  jmp @rep
@done:
  lda #1
  sta d_cash
  rts

; ======================================================= sound
sound_tick:            ; (the siren is now the chase music)
  rts
sound_tick_old:
  lda cop_on
  beq @off
  lda state
  cmp #ST_PLAY
  bne @off
  lda frame
  and #15
  bne @x
  lda #%10110100
  sta $4004
  lda #%00001000
  sta $4005
  lda frame
  and #16
  beq :+
  lda #$A0
  jmp @w
: lda #$D0
@w:
  sta $4006
  lda #%00001000
  sta $4007
  lda #1
  sta siren
@x:
  rts
@off:
  lda siren
  beq @x
  lda #0
  sta siren
  lda #%00110000
  sta $4004
  rts
snd_smash:
  lda #%00011001
  sta $400C
  lda #$05
  sta $400E
  lda #%00011000
  sta $400F
  rts
snd_bump:
  lda #%00010110
  sta $400C
  lda #$0C
  sta $400E
  lda #%00010000
  sta $400F
  rts
snd_achoo:
  lda #%00011100
  sta $400C
  lda #$03
  sta $400E
  lda #%00101000
  sta $400F
  rts
snd_ok:
  lda #%10011111
  sta $4000
  lda #%10111010
  sta $4001
  lda #$C0
  sta $4002
  lda #%00101000
  sta $4003
  rts
snd_bust:
  lda #%10011111
  sta $4000
  lda #%10110011
  sta $4001
  lda #$60
  sta $4002
  lda #%01001001
  sta $4003
  lda #%00011111
  sta $400C
  lda #$0E
  sta $400E
  lda #%00100000
  sta $400F
  rts

; ======================================================= helpers
rand:
  lda seed
  asl a
  bcc :+
  eor #$1D
: sta seed
  rts

read_pad:
  lda pad
  sta pad_old
  lda #1
  sta JOY1
  sta pad
  lsr a
  sta JOY1
@l:
  lda JOY1
  lsr a
  rol pad
  bcc @l
  lda pad_old
  eor #$FF
  and pad
  sta pad_new
  rts

queue_tile:
  ldx qn
  cpx #93
  bcs @full
  lda cy
  lsr a
  lsr a
  lsr a
  ora #$20
  sta queue,x
  lda cy
  asl a
  asl a
  asl a
  asl a
  asl a
  ora cx
  sta queue+1,x
  lda ctile
  sta queue+2,x
  txa
  clc
  adc #3
  sta qn
@full:
  rts

queue_raw:
  ldy qn
  cpy #93
  bcs @f
  sta queue+2,y
  lda qhi
  sta queue,y
  lda qlo
  sta queue+1,y
  tya
  clc
  adc #3
  sta qn
@f:
  rts

put_now:
  lda cy
  lsr a
  lsr a
  lsr a
  ora #$20
  sta PPUADDR
  lda cy
  asl a
  asl a
  asl a
  asl a
  asl a
  ora cx
  sta PPUADDR
  lda ctile
  sta PPUDATA
  rts

put_string:            ; A/Y = pointer to (x, y, text..., 0), screen off
  sta ptr
  sty ptr+1
  ldy #0
  lda (ptr),y
  sta cx
  iny
  lda (ptr),y
  sta cy
  iny
@l:
  lda (ptr),y
  beq @e
  sta ctile
  tya
  pha
  jsr put_now
  pla
  tay
  inc cx
  iny
  jmp @l
@e:
  rts

load_nt:
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #4
  ldy #0
@l:
  lda (ptr),y
  sta PPUDATA
  iny
  bne @l
  inc ptr+1
  dex
  bne @l
  rts

wait_frame:
  lda #1
  sta nmi_flag
@w:
  lda nmi_flag
  bne @w
  rts

ppu_off:
  lda #0
  sta qn
  sta mask_v
  jsr wait_frame
  lda #0
  sta PPUMASK
  rts

ppu_on:
  lda #0
  sta qn
  jsr wait_frame
  lda #%00011110
  sta mask_v
  sta PPUMASK
  rts

; ---- banks and tile uploads (screen must be off)
set_bank:              ; A = bank 0-6 at $8000
  tax
  sta bank_tab,x         ; UxROM: write the same value as the ROM byte (bus conflicts)
  rts

load_chr:              ; copy 8K from ptr (in the current bank) to PPU $0000
  bit PPUSTATUS
  lda #0
  sta PPUADDR
  sta PPUADDR
  ldx #32
  ldy #0
@l:
  lda (ptr),y
  sta PPUDATA
  iny
  bne @l
  inc ptr+1
  dex
  bne @l
  rts

load_town_chr:
  lda #0
  jsr set_bank
  lda #<town_chr
  sta ptr
  lda #>town_chr
  sta ptr+1
  jmp load_chr

nmi:
  pha
  txa
  pha
  tya
  pha
  lda nmi_flag
  beq @skip
  bit PPUSTATUS
  lda #0
  sta OAMADDR
  lda #>OAM
  sta OAMDMA
  ldx #0
@q:
  cpx qn
  beq @qd
  lda queue,x
  sta PPUADDR
  lda queue+1,x
  sta PPUADDR
  lda queue+2,x
  sta PPUDATA
  inx
  inx
  inx
  jmp @q
@qd:
  lda #0
  sta qn
  sta nmi_flag
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  lda #0
  sta PPUADDR
  sta PPUADDR
  sta PPUSCROLL
  sta PPUSCROLL
  lda #%10001000
  sta PPUCTRL
  lda mask_v
  sta PPUMASK
@skip:
  inc frame
  jsr music_tick
  pla
  tay
  pla
  tax
  pla
irq:
  rti

.segment "RODATA"
palette:
  .byte $1A,$00,$10,$09, $1A,$16,$27,$0F, $1A,$11,$21,$31, $1A,$0F,$28,$30
  .byte $1A,$28,$21,$0F, $1A,$30,$02,$16, $1A,$30,$0F,$10, $1A,$30,$21,$0F
scr_x: .byte 0,1,2,0,1,2,0,1,2
pad_gfx: .byte $64,$68,$6C,$70,$74,$78,$7C,$80,$84,$7C,$80,$64,$74,$64,$68,$64
dir_dx: .byte 0,1,1,1,0,$FF,$FF,$FF
dir_dy: .byte $FF,$FF,0,1,1,1,0,$FF
scr_y: .byte 0,0,0,1,1,1,2,2,2
; D-pad bits (U=8 D=4 L=2 R=1) -> direction 0-7, $FF = none
pad_dir:
  .byte $FF,2,6,$FF, 4,3,5,4, 0,1,7,0, $FF,2,6,$FF
img_tab:  .byte 0,1,2,1,0,1,2,1
flip_tab: .byte $00,$00,$00,$80,$80,$C0,$40,$40
; v*3+h  (v: 0 same,1 up/north,2 down/south; h: 0 same,1 right/east,2 left/west)
hint_dir: .byte H_HERE,2,3, 0,4,5, 1,6,7
cop_dir_tab: .byte $FF,2,6, 4,3,5, 0,1,7
cop_sx: .byte 16, 240, 128, 128
cop_sy: .byte 136, 136, 44, 228
hint_txt:
  .byte "GO NORTH      "
  .byte "GO SOUTH      "
  .byte "GO EAST       "
  .byte "GO WEST       "
  .byte "GO NORTH EAST "
  .byte "GO NORTH WEST "
  .byte "GO SOUTH EAST "
  .byte "GO SOUTH WEST "
  .byte "ITS HERE      "
  .byte "ACHOO         "
  .byte "UNCALIBRATED  "
  .byte "BUSTED        "
  .byte "TOO LATE      "
  .byte "SORTED        "
  .byte "PAUSED        "
  .byte "LAMPPOST DOWN "
  .byte "CASH BAG      "
  .byte "BAA           "
  .byte "WATCH IT      "
  .byte "LEVEL UP      "
  .byte "STOP ON IT    "
  .byte "NEXT FLAG     "
  .byte "CHIPS GOT     "
  .byte "PIP IN THE VAN"
  .byte "CHIPS SPILLED "
  .byte "PIP SAYS OI   "
  .byte "MISSED GATE   "
  .byte "GO TO THE FLAG"
  .byte "UNCALIBRATED  "
  .byte "COFFEE PLUS 3 "
  .byte "OIL SLICK     "
  .byte "CONE          "
mis0: .byte "CLIMB AT THE CRAG   "
mis1: .byte "WILD CAMP WITH PIP  "
mis2: .byte "RIDE THE BIKE TRAIL "
mis3: .byte "BLADE AT SKATE PARK "
mis4: .byte "VAN REPAIRS AGAIN   "
mis5: .byte "TALKING LESSONS     "
mis6: .byte "FISH AND CHIPS RUN  "
mis7: .byte "PICK UP PIP         "
mis8: .byte "SNOWBOARD THE SLOPE "
mis9: .byte "CHIPS TO CAMP QUICK "
mis10: .byte "TAKE PIP CLIMBING   "
mis11: .byte "CLIMB AT THE CRAG   "
mis_lo: .byte <mis0,<mis1,<mis2,<mis3,<mis4,<mis5,<mis6,<mis7,<mis8,<mis9,<mis10,<mis11
mis_hi: .byte >mis0,>mis1,>mis2,>mis3,>mis4,>mis5,>mis6,>mis7,>mis8,>mis9,>mis10,>mis11
hud_tmpl:
  .byte "                                "
  .byte " CASH 00000  HEAT       VANS 3  "
  .byte "                      TIME 00   "
  .byte "                                "
str_over1: .byte 10, 7, "GAME OVER", 0
str_over2: .byte 8, 9, "STILL UNEVOLVED", 0
str_over3: .byte 10, 13, "CASH", 0
str_over4: .byte 10, 16, "BEST", 0
str_over5: .byte 10, 22, "PRESS START", 0
str_sorted: .byte 13, 5, "SORTED", 0
str_slow:   .byte 12, 5, "TOO SLOW", 0
str_made:   .byte 10, 5, "YOU MADE IT", 0
title_lo: .byte <str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_sorted,<str_slow,<str_made,<str_made,<str_made
title_hi: .byte >str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_sorted,>str_slow,>str_made,>str_made,>str_made
str_c1: .byte 7, 5, "CLIMB AT THE CRAG", 0
str_c2: .byte 5, 9, "PRESS A WHEN THE STAR", 0
str_c5: .byte 8, 11, "IS IN THE BOX", 0
str_c3: .byte 6, 18, "HOLDS        OF 5", 0
str_c4: .byte 6, 20, "SLIPS        OF 3", 0
str_scash: .byte 10, 20, "CASH", 0
sc1_0: .byte 11, 13, "TOPPED OUT", 0
sc2_0: .byte 6, 15, "PIP FLASHED IT FIRST", 0
sc1_1: .byte 10, 13, "TENT PITCHED", 0
sc2_1: .byte 4, 15, "ON A SLOPE  UNCALIBRATED", 0
sc1_2: .byte 7, 13, "SENT THE DOWNHILL", 0
sc2_2: .byte 5, 15, "FELL OFF AT THE BOTTOM", 0
sc1_3: .byte 11, 13, "BLADES ON", 0
sc2_3: .byte 8, 15, "STILL CANT STOP", 0
sc1_4: .byte 11, 13, "VAN FIXED", 0
sc2_4: .byte 5, 15, "UNTIL THE NEXT SNEEZE", 0
sc1_5: .byte 7, 13, "LESSON ONE  WORDS", 0
sc2_5: .byte 5, 15, "GRADE  STILL UNEVOLVED", 0
sc1_6: .byte 10, 13, "EXTRA SCRAPS", 0
sc2_6: .byte 5, 15, "PIP NICKED YOUR CHIPS", 0
sc1_7: .byte 7, 13, "PIP IS IN THE VAN", 0
sc2_7: .byte 5, 15, "SHE SAYS YOU ARE LATE", 0
sc1_8: .byte 7, 13, "SHREDDED THE SLOPE", 0
sc2_8: .byte 5, 15, "FACE FIRST INTO POWDER", 0
sc1_9: .byte 8, 13, "CHIPS STILL WARM", 0
sc2_9: .byte 5, 15, "PIP NICKED THEM ANYWAY", 0
sc1_10: .byte 7, 13, "PIP IS AT THE CRAG", 0
sc2_10: .byte 5, 15, "SHE SAYS DRIVE BETTER", 0
sc1_11: .byte 12, 13, "FELL OFF", 0
sc2_11: .byte 5, 15, "PIP TOPPED IT INSTEAD", 0
sc1_12: .byte 7, 13, "THE VAN BROKE DOWN", 0
sc2_12: .byte 8, 15, "STILL IN FRANCE", 0
sc1_13: .byte 5, 13, "WELCOME TO ALBARRACIN", 0
sc2_13: .byte 10, 15, "GO CLIMB NOW", 0
sc1_14: .byte 8, 13, "SUN SEA AND SAND", 0
sc2_14: .byte 5, 15, "BEACH DAY  NO WETSUIT", 0
sc1_15: .byte 11, 13, "MONTSERRAT", 0
sc2_15: .byte 6, 15, "MAD ROCKS  GO CLIMB", 0
scene1_lo: .byte <sc1_0,<sc1_1,<sc1_2,<sc1_3,<sc1_4,<sc1_5,<sc1_6,<sc1_7,<sc1_8,<sc1_9,<sc1_10,<sc1_11,<sc1_12,<sc1_13,<sc1_14,<sc1_15
scene1_hi: .byte >sc1_0,>sc1_1,>sc1_2,>sc1_3,>sc1_4,>sc1_5,>sc1_6,>sc1_7,>sc1_8,>sc1_9,>sc1_10,>sc1_11,>sc1_12,>sc1_13,>sc1_14,>sc1_15
scene2_lo: .byte <sc2_0,<sc2_1,<sc2_2,<sc2_3,<sc2_4,<sc2_5,<sc2_6,<sc2_7,<sc2_8,<sc2_9,<sc2_10,<sc2_11,<sc2_12,<sc2_13,<sc2_14,<sc2_15
scene2_hi: .byte >sc2_0,>sc2_1,>sc2_2,>sc2_3,>sc2_4,>sc2_5,>sc2_6,>sc2_7,>sc2_8,>sc2_9,>sc2_10,>sc2_11,>sc2_12,>sc2_13,>sc2_14,>sc2_15
title_nam: .incbin "title.nam"
bank_tab: .byte 0,1,2,3,4,5,6,7

.include "road.s"
.include "music_engine.s"
.segment "VECTORS"
  .word nmi, reset, irq

.segment "BANK0"
town_chr: .incbin "game.chr"
