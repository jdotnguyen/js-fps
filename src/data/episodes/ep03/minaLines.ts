/** Ordered exchanges in By Lunch. Each key begins at a player action or a scene cue. */
export const minaLines = {
  desk: [
    'byl_desk_01', 'byl_desk_02', 'byl_desk_03', 'byl_desk_04',
    'byl_desk_05', 'byl_desk_06',
  ],
  coffee: [
    'byl_coffee_01', 'byl_coffee_02', 'byl_coffee_03', 'byl_coffee_04',
    'byl_coffee_05', 'byl_coffee_06', 'byl_coffee_07',
  ],
  sip: ['byl_sip_01'],
  interrupt: ['byl_interrupt_01', 'byl_interrupt_02'],
  variance: ['byl_variance_01', 'byl_variance_02', 'byl_variance_03', 'byl_variance_04'],
  management: ['byl_management_01', 'byl_management_02', 'byl_management_03', 'byl_management_04'],
  haleDesk: [
    'byl_hale_desk_01', 'byl_hale_desk_02', 'byl_hale_desk_03', 'byl_hale_desk_04',
    'byl_hale_desk_05', 'byl_hale_desk_06', 'byl_hale_desk_07', 'byl_hale_desk_08',
    'byl_hale_desk_09', 'byl_hale_desk_10', 'byl_hale_desk_11', 'byl_hale_desk_12',
  ],
  gone: ['byl_gone_01'],
  visitor: ['byl_visitor_01', 'byl_visitor_02', 'byl_visitor_03', 'byl_visitor_04'],
  officer: ['byl_officer_01'],
  squad: [
    'byl_squad_01', 'byl_squad_02', 'byl_squad_03', 'byl_squad_04',
    'byl_squad_05', 'byl_squad_06', 'byl_squad_07',
  ],
  jayHale: [
    'byl_jay_hale_01', 'byl_jay_hale_02', 'byl_jay_hale_03', 'byl_jay_hale_04',
    'byl_jay_hale_05',
  ],
  departure: [
    'byl_departure_01', 'byl_departure_02', 'byl_departure_03', 'byl_departure_04',
    'byl_departure_05',
  ],
  boardroom: ['byl_boardroom_01', 'byl_boardroom_02', 'byl_boardroom_03'],
  manifest: [
    'byl_manifest_01', 'byl_manifest_02', 'byl_manifest_03', 'byl_manifest_04',
    'byl_manifest_05', 'byl_manifest_06', 'byl_manifest_07', 'byl_manifest_08',
    'byl_manifest_09', 'byl_manifest_10', 'byl_manifest_11', 'byl_manifest_12',
    'byl_manifest_13', 'byl_manifest_14', 'byl_manifest_15', 'byl_manifest_16',
    'byl_manifest_17',
  ],
  greeting: ['byl_greeting_01'],
  announcement: ['pa_gallery_call_01'],
  upstairs: [
    'byl_upstairs_01', 'byl_upstairs_02', 'byl_upstairs_03', 'byl_upstairs_04',
    'byl_upstairs_05', 'byl_upstairs_06',
  ],
  drill: ['byl_drill_01', 'byl_drill_02'],
  forest: ['byl_forest_01', 'byl_forest_02', 'byl_forest_03', 'byl_forest_04'],
  alarm: ['drop_pa_lockdown_01'],
  bag: ['byl_bag_01', 'byl_bag_02', 'byl_bag_03', 'byl_bag_04'],
  hydro: [
    'byl_hydro_01', 'byl_hydro_02', 'byl_hydro_03', 'byl_hydro_04',
    'byl_hydro_05', 'byl_hydro_06',
  ],
  hello: ['byl_hello_01'],
  security: ['byl_security_01'],
  director: [
    'byl_director_01', 'byl_director_02', 'byl_director_03', 'byl_director_04',
    'byl_director_05', 'byl_director_06', 'byl_director_07', 'byl_director_08',
    'byl_director_09',
  ],
  holm: ['byl_holm_01', 'byl_holm_02', 'byl_holm_03'],
  ferreira: [
    'byl_ferreira_01', 'byl_ferreira_02', 'byl_ferreira_03', 'byl_ferreira_04',
    'byl_ferreira_05', 'byl_ferreira_06',
  ],
  oyelaran: ['byl_oyelaran_01', 'byl_oyelaran_02', 'byl_oyelaran_03'],
  duval: [
    'byl_duval_01', 'byl_duval_02', 'byl_duval_03', 'byl_duval_04',
    'byl_duval_05', 'byl_duval_06',
  ],
  medbay: ['byl_medbay_01', 'byl_medbay_02'],
  brandt: ['byl_brandt_01', 'byl_brandt_02', 'byl_brandt_03'],
  knock: ['byl_knock_01', 'byl_knock_02'],
  abara: ['byl_abara_01', 'byl_abara_02', 'byl_abara_03', 'byl_abara_04'],
  nine: [
    'byl_nine_01', 'byl_nine_02', 'byl_nine_03', 'byl_nine_04',
    'byl_nine_05', 'byl_nine_06', 'byl_nine_07', 'byl_nine_08',
    'byl_nine_09',
  ],
  lunch: [
    'byl_lunch_01', 'byl_lunch_02', 'byl_lunch_03', 'byl_lunch_04',
    'byl_lunch_05',
  ],
  wait: ['byl_wait_01'],
  acknowledge: ['byl_acknowledge_01'],
};
export type MinaExchange = keyof typeof minaLines;
