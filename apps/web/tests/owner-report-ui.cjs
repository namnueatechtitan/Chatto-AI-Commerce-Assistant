process.env.CHATTO_DASHBOARD_UI = '1';
process.env.CHATTO_OWNER_REPORT_UI = '1';
process.env.CHATTO_RESPONSIVE_BUILD_DIR ||= '.next-owner-report';
require('./responsive-ui.cjs');
