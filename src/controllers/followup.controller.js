const followupService = require('../services/followup.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const list = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const result = await followupService.list({
    status,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });
  ApiResponse.paginated(res, result.followUps, result.total, result.page, result.limit);
});

const markContacted = asyncHandler(async (req, res) => {
  const followUp = await followupService.markContacted(req.params.id);
  ApiResponse.success(res, followUp, 'Marked as contacted');
});

const snooze = asyncHandler(async (req, res) => {
  const { days } = req.body;
  const followUp = await followupService.snooze(req.params.id, days || 7);
  ApiResponse.success(res, followUp, 'Follow-up snoozed');
});

const addNote = asyncHandler(async (req, res) => {
  const { text } = req.body;
  const followUp = await followupService.addNote(req.params.id, text);
  ApiResponse.success(res, followUp, 'Note added');
});

module.exports = { list, markContacted, snooze, addNote };
