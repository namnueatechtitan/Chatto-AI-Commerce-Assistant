process.env.CHATTO_DASHBOARD_UI = '1';
process.env.CHATTO_SIDEBAR_UI = '1';
process.env.CHATTO_RESPONSIVE_BUILD_DIR ||= '.next-sidebar-tests';
require('./responsive-ui.cjs');
