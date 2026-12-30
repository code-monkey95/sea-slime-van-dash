; ======================================================= music: pulse 2 melody + triangle bass, ticked from NMI
.segment "RODATA"
.include "music.inc"
.segment "CODE"
music_tick:
  lda m_on
  beq @x
  dec m_ta
  bne @b
  jsr m_nexta
@b:
  lda m_on
  beq @x
  dec m_tb
  bne @x
  jsr m_nextb
@x:
  rts

m_nexta:
  ldy m_ia
  lda (m_pa),y
  cmp #$FF
  bne :+
  ldy #0
  lda (m_pa),y
: cmp #$FE
  bne :+
  jmp music_stop          ; a jingle finished
: tax
  iny
  lda (m_pa),y
  sta m_ta
  iny
  sty m_ia
  cpx #0
  bne :+
  lda #%00110000          ; rest
  sta $4004
  rts
: lda #%10110110          ; 50% duty, constant volume 6
  sta $4004
  lda #$08
  sta $4005               ; no sweep
  lda mus_plo-1,x
  sta $4006
  lda mus_phi-1,x
  ora #$08
  sta $4007
  rts

m_nextb:
  ldy m_ib
  lda (m_pb),y
  cmp #$FF
  bne :+
  ldy #0
  lda (m_pb),y
: cmp #$FE
  bne :+
  lda #$80
  sta $4008
  lda #0
  sta $400B
  lda #255
  sta m_tb
  rts
: tax
  iny
  lda (m_pb),y
  sta m_tb
  iny
  sty m_ib
  cpx #0
  bne :+
  lda #$80
  sta $4008
  lda #0
  sta $400B
  rts
: lda #$FF
  sta $4008
  lda mus_tlo-1,x
  sta $400A
  lda mus_thi-1,x
  ora #$08
  sta $400B
  rts

music_stop:
  lda #0
  sta m_on
  sta m_jing
  sta m_song
  lda #%00110000
  sta $4004
  lda #$80
  sta $4008
  lda #0
  sta $400B
  rts

play_song:                ; A = song number (0 = silence)
  cmp m_song
  bne :+
  rts
: pha
  lda #0
  sta m_on
  pla
  sta m_song
  tax
  bne :+
  jmp music_stop
: lda song_alo,x
  sta m_pa
  lda song_ahi,x
  sta m_pa+1
  lda song_blo,x
  sta m_pb
  lda song_bhi,x
  sta m_pb+1
  lda song_jingle,x
  sta m_jing
  lda #0
  sta m_ia
  sta m_ib
  lda #1
  sta m_ta
  sta m_tb
  sta m_on
  rts

music_select:             ; town: the right tune for where you are
  lda m_jing
  bne @x
  lda #SONG_TOWN
  ldx scr
  cpx #8
  bne :+
  lda #SONG_SNOW
: ldx cop_on
  beq :+
  lda #SONG_CHASE
: jmp play_song
@x:
  rts
