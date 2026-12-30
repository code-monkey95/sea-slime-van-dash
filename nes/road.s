; ======================================================= DRIVE TO SPAIN: behind-the-van road stage
; The road picture lives in nametables $2000/$2400 (512 wide, road centre at x=256).
; After sprite 0 hits at the horizon, a timed loop rewrites the X scroll every scanline
; from a curve table, which bends the road.
R_HOR   = 112
R_LINES = 128
R_VANY  = 199

.segment "BANK1"
road_chr: .incbin "road.chr"
road_nam: .incbin "road.nam"
.include "road_tables.inc"

.segment "BANK2"
scene0: .incbin "scene_0.bin"
scene1: .incbin "scene_1.bin"
.segment "BANK3"
scene2: .incbin "scene_2.bin"

.segment "CODE"
road_stage:
  jsr ppu_off
  jsr hide_all
  lda #1
  jsr set_bank
  lda #<road_chr
  sta ptr
  lda #>road_chr
  sta ptr+1
  jsr load_chr
  ; both nametables
  bit PPUSTATUS
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  lda #<road_nam
  sta ptr
  lda #>road_nam
  sta ptr+1
  ldx #8
  ldy #0
@nt:
  lda (ptr),y
  sta PPUDATA
  iny
  bne @nt
  inc ptr+1
  dex
  bne @nt
  ; palettes
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
@pal:
  lda road_pal,x
  sta PPUDATA
  inx
  cpx #32
  bne @pal
  ; HUD text
  lda r_leg
  asl a
  tax
  lda dest_names,x
  sta ptr
  lda dest_names+1,x
  sta ptr+1
  ldy #0
@dn:
  lda (ptr),y
  beq @dnd
  sta ctile
  tya
  clc
  adc #4
  sta cx
  lda #1
  sta cy
  tya
  pha
  jsr put_now
  pla
  tay
  iny
  jmp @dn
@dnd:
  lda #<str_rto
  ldy #>str_rto
  jsr put_string
  lda #<str_rkm
  ldy #>str_rkm
  jsr put_string
  lda #<str_rtime
  ldy #>str_rtime
  jsr put_string
  ; state
  lda #0
  sta r_dl
  sta r_dm
  sta r_dh
  sta r_speed
  sta r_phase
  sta r_msgt
  sta r_cd
  sta r_spin
  sta r_blind
  sta o_on
  sta o_on+1
  sta o_on+2
  lda #112
  sta r_cu
  sta r_ct
  lda #90
  sta r_segt
  lda #128
  sta r_vx
  lda #55
  sec
  sbc level
  sta r_time
  lda #0
  sta r_tf
  lda #60
  sta r_spawn
  lda #1
  sta r_dirty
  jsr r_hud_now
  ; sprite 0 marker at the horizon, behind the background
  lda #102
  sta OAM
  lda #DOT_T
  sta OAM+1
  lda #$20
  sta OAM+2
  lda #240
  sta OAM+3
  jsr ppu_on
  lda #SONG_ROAD
  jsr play_song
  lda #ST_PLAY
  sta state
@frame:
  jsr wait_frame
  jsr read_pad
  jsr r_logic
  lda r_result
  bne @done
  lda r_blind
  bne @frame              ; eyes shut: no background, no split this frame
  jsr r_split
  jmp @frame
@done:
  ; back to town
  jsr ppu_off
  jsr hide_all
  jsr load_town_chr
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
: lda palette,x
  sta PPUDATA
  inx
  cpx #32
  bne :-
  lda r_result
  cmp #1
  bne @fail
  ldx #2
  lda #5
  jsr add_cash            ; +500 for getting there
  lda r_leg
  jsr dest_scene
  inc r_leg
  lda r_leg
  cmp #3
  bcc :+
  lda #0
  sta r_leg
: jmp @back
@fail:
  lda #SONG_OVER
  jsr play_song
  lda #12
  sta done_job
  jsr job_scene_text
@back:
  lda #0
  sta msg_t
  sta r_result
  jsr new_sneeze
  jsr load_screen
  rts

; ---- the scanline split. Called with the screen on, before line ~108.
r_split:
  lda r_cu
  lsr a
  lsr a
  lsr a
  lsr a
  tax                     ; level 0..14
  lda rc_lo,x
  sta r_cp
  lda rc_hi,x
  sta r_cp+1
@w0:
  bit PPUSTATUS           ; wait for last frame's hit flag to clear
  bvs @w0
@w1:
  bit PPUSTATUS
  bvc @w1                 ; hit: we are on line 110, x ~240
  ldx #19                 ; ~1 line of delay
@d0:
  dex
  bne @d0
  ldy #0
@line:                    ; 113 cycles per line
  bit PPUSTATUS           ; 4  reset the write latch
  lda (r_cp),y            ; 5
  sta PPUSCROLL           ; 4
  ldx #18                 ; 2
@d:
  dex                     ; 2
  bne @d                  ; 3 (2)  -> 89
  nop                     ; 2
  nop                     ; 2
  iny                     ; 2
  cpy #116                ; 2  (bottom lines barely bend: stop early to catch vblank)
  bne @line               ; 3
  rts

; ---- one frame of driving
r_logic:
  ; timer
  inc r_tf
  lda r_tf
  cmp #60
  bcc @t
  lda #0
  sta r_tf
  dec r_time
  lda #1
  sta r_dirty
  lda r_time
  bne @t
  lda #2
  sta r_result            ; out of time
  rts
@t:
  jmp @spd               ; sneezes removed
  ; sneezes
  lda r_blind
  beq :+
  dec r_blind
  bne :+
  lda #%00011110
  sta mask_v
: lda sneeze_t
  bne :+
  lda sneeze_t+1
  bne :+
  jsr new_sneeze
  lda #40
  sta r_blind
  lda #%00010100
  sta mask_v
  lda #R_ACHOO
  jsr r_msg
  jsr snd_achoo
  jmp @spd
: lda sneeze_t
  bne :+
  dec sneeze_t+1
: dec sneeze_t
@spd:
  ; speed: A = go, B = brake
  lda pad
  and #BTN_A
  beq @noa
  lda frame
  and #1
  bne @sdone
  lda r_speed
  cmp r_max
  bcs @sdone
  inc r_speed
  jmp @sdone
@noa:
  lda pad
  and #BTN_B
  beq @coast
  lda r_speed
  cmp #3
  bcc :+
  sbc #2
  sta r_speed
  jmp @sdone
: lda #0
  sta r_speed
  jmp @sdone
@coast:
  lda frame
  and #3
  bne @sdone
  lda r_speed
  beq @sdone
  dec r_speed
@sdone:
  ; off the road? centre of road at the van's line
  jsr r_level_ptr
  ldy #111
  lda #0
  sec
  sbc (r_cp),y            ; 256 - scroll = road centre on screen
  sta tmp
  lda r_vx
  jsr absdiff
  cmp #100
  lda #48
  bcc :+
  lda #14                 ; grass: slow
: sta r_max
  lda r_speed
  cmp r_max
  bcc :+
  lda r_max
  sta r_speed
:
  ; steering
  lda r_speed
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc #1
  sta tmp2                ; steer amount 1..4
  lda r_spin
  beq @steer
  dec r_spin
  lda frame
  and #8
  beq :+
  lda r_vx
  clc
  adc #2
  sta r_vx
  jmp @cent
: lda r_vx
  sec
  sbc #2
  sta r_vx
  jmp @cent
@steer:
  lda pad
  and #BTN_LEFT
  beq :+
  lda r_vx
  sec
  sbc tmp2
  sta r_vx
: lda pad
  and #BTN_RIGHT
  beq @cent
  lda r_vx
  clc
  adc tmp2
  sta r_vx
@cent:
  ; bends push the van outwards
  lda r_cu
  sec
  sbc #112
  beq @clamp
  bmi @left
  lda r_speed
  cmp #20
  bcc @clamp
  lda frame
  and #1
  bne @clamp
  dec r_vx
  jmp @clamp
@left:
  lda r_speed
  cmp #20
  bcc @clamp
  lda frame
  and #1
  bne @clamp
  inc r_vx
@clamp:
  lda r_vx
  cmp #20
  bcs :+
  lda #20
  sta r_vx
: cmp #236
  bcc :+
  lda #236
  sta r_vx
:
  ; distance
  lda r_dl
  clc
  adc r_speed
  sta r_dl
  bcc :+
  inc r_dm
  bne :+
  inc r_dh
: ; arrived? (goal = 90 * 1024 = $16800)
  lda r_dh
  cmp #$01
  bcc @notyet
  bne @arr
  lda r_dm
  cmp #$68
  bcc @notyet
@arr:
  lda #1
  sta r_result
  rts
@notyet:
  ; km left = 90 - (dist >> 10)
  lda r_dm
  sta tmp
  lda r_dh
  lsr a
  ror tmp
  lsr a
  ror tmp                 ; tmp = dist >> 10
  lda #90
  sec
  sbc tmp
  cmp r_km
  beq :+
  sta r_km
  lda #1
  sta r_dirty
:
  ; kerb stripes move with speed
  lda r_phase
  clc
  adc r_speed
  sta r_phase
  bcc @curve
  lda #$3F
  sta qhi
  lda #$02
  sta qlo
  lda r_stripe
  eor #1
  sta r_stripe
  beq :+
  lda #$30
  jsr queue_raw
  lda #$03
  sta qlo
  lda #$16
  jsr queue_raw
  jmp @curve
: lda #$16
  jsr queue_raw
  lda #$03
  sta qlo
  lda #$30
  jsr queue_raw
@curve:
  ; bends: ease r_cu towards r_ct, new target every so often
  lda r_speed
  beq @objs
  dec r_segt
  bne :+
  jsr rand
  and #$3F
  clc
  adc #50
  sta r_segt
  jsr rand
  and #$0F
  cmp #15
  bcc @tg
  lda #7
@tg:
  asl a
  asl a
  asl a
  asl a
  sta r_ct                ; 0..224, 112 = straight
: lda r_cu
  cmp r_ct
  beq @objs
  bcc :+
  dec r_cu
  jmp @objs
: inc r_cu
@objs:
  jsr r_objects
  jsr r_draw
  jsr r_hud
  rts

r_level_ptr:
  lda r_cu
  lsr a
  lsr a
  lsr a
  lsr a
  tax
  lda rc_lo,x
  sta r_cp
  lda rc_hi,x
  sta r_cp+1
  rts

; ---- obstacles: 3 slots, each moving from the horizon (line 0) towards the van
r_objects:
  lda r_cd
  beq :+
  dec r_cd
: ; spawn
  lda r_speed
  beq @move
  dec r_spawn
  bne @move
  jsr rand
  and #$1F
  clc
  adc #28
  sec
  sbc level
  sbc level
  sta r_spawn
  ldx #0
@find:
  lda o_on,x
  beq @new
  inx
  cpx #3
  bne @find
  jmp @move
@new:
  lda #1
  sta o_on,x
  lda #0
  sta o_il,x
  sta o_ih,x
  jsr rand
  and #7
  tay
  lda kind_pick,y
  sta o_kind,x
: jsr rand
  and #3
  cmp #3
  beq :-
  sta o_lane,x            ; 0 left, 1 middle, 2 right
@move:
  ldx #0
@m:
  lda o_on,x
  beq @next
  ; step = speed * (line + 8) / 1024 lines per frame (8.8 fixed point)
  lda o_ih,x
  clc
  adc #8
  sta tmp
  lda r_speed
  jsr mul8                ; tmp16 = A * tmp  (res_l, res_h)
  lsr res_h
  ror res_l
  lsr res_h
  ror res_l
  lda o_il,x
  clc
  adc res_l
  sta o_il,x
  lda o_ih,x
  adc res_h
  sta o_ih,x
  cmp #R_LINES
  bcc @hit
  lda #0
  sta o_on,x
  jmp @next
@hit:
  ; close to the van?
  cmp #90
  bcc @next
  cmp #122
  bcs @next
  stx tmp3
  jsr r_objx              ; A = object x centre
  sta tmp
  lda r_vx
  jsr absdiff
  ldx tmp3
  cmp #20
  bcs @next
  lda r_cd
  bne @next
  lda #0
  sta o_on,x
  jsr r_bump
  ldx tmp3
@next:
  inx
  cpx #3
  bne @m
  rts

r_bump:                   ; X = slot
  lda #40
  sta r_cd
  lda o_kind,x
  cmp #4
  bne @bad
  ; coffee: +3 seconds
  lda r_time
  clc
  adc #3
  sta r_time
  lda #1
  sta r_dirty
  jsr snd_ok
  lda #R_COFFEE
  jmp r_msg
@bad:
  cmp #2
  bne @thump
  lda #50                 ; oil: spin
  sta r_spin
  lda r_speed
  lsr a
  sta r_speed
  jsr snd_bump
  lda #R_OIL
  jmp r_msg
@thump:
  tay
  lda #16
  sta r_speed
  jsr snd_bump
  lda r_hitmsg,y
  jmp r_msg

r_objx:                   ; X = slot -> A = screen x of its centre (clamped)
  ldy o_ih,x
  lda #0
  sec
  sbc (r_cp),y            ; road centre
  sta tmp
  lda o_lane,x
  cmp #1
  beq @c
  bcc @l
  lda tmp
  clc
  adc r_lane,y
  bcc :+
  lda #255
: rts
@l:
  lda tmp
  sec
  sbc r_lane,y
  bcs :+
  lda #0
: rts
@c:
  lda tmp
  rts

; ---- sprites: van + objects
r_draw:
  ; van 32x24 at r_vx
  lda r_vx
  sec
  sbc #16
  sta mx
  ldx #4                  ; OAM index (after sprite 0)
  ldy #0
@vr:
  lda #R_VANY
  sta tmp
  cpy #4
  bcc :+
  lda #R_VANY+8
  sta tmp
: cpy #8
  bcc :+
  lda #R_VANY+16
  sta tmp
: lda tmp
  sta OAM,x
  tya
  clc
  adc #VAN_T
  sta OAM+1,x
  lda #0
  sta OAM+2,x
  tya
  and #3
  asl a
  asl a
  asl a
  clc
  adc mx
  sta OAM+3,x
  inx
  inx
  inx
  inx
  iny
  cpy #12
  bne @vr
  stx moam                ; next free OAM byte
  ; objects
  ldx #0
@o:
  stx tmp3
  lda o_on,x
  bne :+
  jmp @onext
: jsr r_objx
  sta mx                  ; centre x
  ldx tmp3
  lda o_ih,x
  sta my                  ; line
  ; size by line
  ldy o_kind,x
  lda my
  cmp #36
  bcs :+
  lda obj_t0,y
  sta mbase
  lda #1
  sta mflip               ; tiles across
  jmp @sz
: cmp #78
  bcs :+
  lda obj_t1,y
  sta mbase
  lda #2
  sta mflip
  jmp @sz
: lda obj_t2,y
  sta mbase
  lda #3
  sta mflip
@sz:
  lda k_pal,y
  sta mattr
  ; top-left: x - size/2, y = horizon + line - size
  lda mflip
  asl a
  asl a                   ; size/2 = tiles*4
  sta tmp
  lda mx
  sec
  sbc tmp
  sta mx
  bcs :+
  lda #0
  sta mx
: lda mflip
  asl a
  asl a
  asl a
  sta tmp
  lda my
  clc
  adc #R_HOR
  sec
  sbc tmp
  sta my
  ; emit tiles
  ldy #0                  ; row
@row:
  ldx #0                  ; col
@col:
  stx tmp2
  sty ctile
  ldx moam
  cpx #252
  bcs @full
  ; y
  tya
  asl a
  asl a
  asl a
  clc
  adc my
  sta OAM,x
  ; tile = base + row*tiles + col
  lda #0
  ldy mflip
: dey
  bmi :+
  clc
  adc ctile
  jmp :-
: clc
  adc tmp2
  clc
  adc mbase
  sta OAM+1,x
  lda mattr
  sta OAM+2,x
  lda tmp2
  asl a
  asl a
  asl a
  clc
  adc mx
  sta OAM+3,x
  bcc :+
  lda #$FF                ; wrapped past the right edge: hide
  sta OAM,x
: txa
  clc
  adc #4
  sta moam
  ldy ctile
  ldx tmp2
  inx
  cpx mflip
  bne @col
  iny
  cpy mflip
  bne @row
@full:
@onext:
  ldx tmp3
  inx
  cpx #3
  beq :+
  jmp @o
: ; hide the rest
  ldx moam
  lda #$FF
: sta OAM,x
  inx
  inx
  inx
  inx
  bne :-
  rts

; ---- HUD
r_msg:                    ; A = road message number
  sta r_msgn
  lda #70
  sta r_msgt
  lda #1
  sta r_dirty
  rts

r_hud:
  lda r_msgt
  beq :+
  dec r_msgt
  bne :+
  lda #1
  sta r_dirty
: lda r_dirty
  bne :+
  rts
: lda #0
  sta r_dirty
r_hud_q:
  ; km
  lda r_km
  jsr two_digits
  lda #26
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
  ; time
  lda r_time
  jsr two_digits
  lda #7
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
  ; message line
  lda r_msgt
  beq @clr
  lda r_msgn
  jsr hint_ptr
  jmp @put
@clr:
  lda #<r_blank
  sta ptr
  lda #>r_blank
  sta ptr+1
@put:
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

r_hud_now:                ; screen off: straight in (uses the queue path, flushed at ppu_on)
  lda #90
  sta r_km
  jmp r_hud_q

two_digits:               ; A -> tmp tens, tmp2 units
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

mul8:                     ; A * tmp -> res_h:res_l  (uses Y)
  sta res_l
  lda #0
  ldy #8
  lsr res_l
@l:
  bcc :+
  clc
  adc tmp
: ror a
  ror res_l
  dey
  bne @l
  sta res_h
  rts

; ---- arrival / text scenes on a black screen (town tiles loaded)
dest_scene:               ; A = leg (0 Albarracin, 1 the sea, 2 Montserrat): full-screen picture
  sta tmp3
  jsr ppu_off
  jsr hide_all
  ldx tmp3
  lda scene_bank,x
  jsr set_bank
  ldx tmp3
  lda scene_lo,x
  sta ptr
  lda scene_hi,x
  sta ptr+1
  ; 4K of background tiles
  bit PPUSTATUS
  lda #0
  sta PPUADDR
  sta PPUADDR
  ldx #16
  ldy #0
@c:
  lda (ptr),y
  sta PPUDATA
  iny
  bne @c
  inc ptr+1
  dex
  bne @c
  ; nametable
  lda #$20
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #4
@n:
  lda (ptr),y
  sta PPUDATA
  iny
  bne @n
  inc ptr+1
  dex
  bne @n
  ; palette
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
@p:
  lda (ptr),y
  sta PPUDATA
  iny
  cpy #16
  bne @p
  jsr ppu_on
  lda #SONG_ARRIVE
  jsr play_song
  ldx #0
@w:
  jsr wait_frame
  jsr read_pad
  cpx #60
  bcc :+
  lda pad_new
  and #(BTN_A|BTN_START)
  bne @go
: inx
  cpx #255
  bne @w
@go:
  jsr ppu_off
  jsr load_town_chr
  lda #$3F
  sta PPUADDR
  lda #$00
  sta PPUADDR
  ldx #0
: lda palette,x
  sta PPUDATA
  inx
  cpx #32
  bne :-
  rts

.segment "RODATA"
road_pal:
  .byte $1A,$00,$16,$30, $1A,$21,$12,$30, $1A,$0F,$28,$30, $1A,$0F,$28,$30
  .byte $1A,$28,$21,$0F, $1A,$30,$0F,$16, $1A,$30,$0F,$10, $1A,$27,$30,$0F
kind_pick: .byte 0,1,1,2,3,3,4,0
k_pal:     .byte 2,1,3,3,3
r_hitmsg:  .byte H_BAA, H_WATCH, 0, R_CONE, 0
scene_bank: .byte 2,2,3
scene_lo: .byte <scene0,<scene1,<scene2
scene_hi: .byte >scene0,>scene1,>scene2
dest_names: .word dn0, dn1, dn2
dn0: .byte "ALBARRACIN", 0
dn1: .byte "THE SEA", 0
dn2: .byte "MONTSERRAT", 0
str_rto:   .byte 1, 1, "TO", 0
str_rkm:   .byte 23, 2, "KM", 0
str_rtime: .byte 2, 2, "TIME", 0
r_blank:   .byte "              "
.segment "CODE"
