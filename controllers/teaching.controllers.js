import TeachingModel from "../models/teaching.models.js";
export const getTeachingList = async (req, res) => {
  const { Room: roomId, Course: courseId, Time: timeId } = req.body;
    let { page, limit } = req.body;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
  try {
    const teachingData = await TeachingModel.getTeachingData(roomId, courseId, timeId,page, limit);

    const resultData = teachingData.map((row) => {
      const start = new Date(`1970-01-01T${row.TimeStart}Z`);
      const end = new Date(`1970-01-01T${row.TimeEnd}Z`);
      const diffMs = end - start;
      const totalMinutes = Math.floor(diffMs / (1000 * 60));
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      
      return {
        ...row,
        Duration: `${hours}h ${minutes}m`,
      };
    });

    res.json(resultData);
  } catch (err) {
    console.error('Error fetching teaching data:', err);
    res.status(500).json({ 
      error: 'An error occurred while fetching teaching data',
      details: err.message 
    });
  }
};


export const getTeachingClass = async (req, res) => {
    try {
        const { InstructorId, CourseId, Time, Batch } = req.body;

        // Prepare filter object
        const filters = { InstructorId, CourseId, Time, Batch };

        // Fetch filtered teaching data
        const data = await TeachingModel.teachingData(filters);
        console.log('Filtered Data:', data);

        return res.status(200).json(data);
    } catch (error) {
        console.error('Error fetching teaching data:', error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
};

// Get teaching by ID
export const getTeachingById = async (req, res) => {
  try {
    const { id } = req.params;
    const teaching = await TeachingModel.getTeachingById(id);
    if (!teaching) {
      return res.status(404).json({ message: "Teaching not found" });
    }
    res.status(200).json(teaching);
  } catch (error) {
    res.status(500).json({ message: "Error fetching teaching", error });
  }
};

// Create a new teaching
export const createTeaching = async (req, res) => {
  try {
    const data = req.body;
    const result = await TeachingModel.createTeaching(data);
    if(!result.affectedRows) res.status(201).json({Message: 'Failed to create data!'})
    res.status(200).json({ Message: "Teaching created successfully", id: result.insertId });
  } catch (error) {
    res.status(500).json({ Message: "Error creating teaching", error });
  }
};

// Update a teaching record
export const updateTeaching = async (req, res) => {
  const Id = req.query.Id ?? req.body.Id
  const createdBy = req.audit.CreatedBy
  const updatedBy = req.audit.UpdatedBy
  const data = req.body;
  if (!Id) {
    return res.status(400).json({ Message: "Teaching ID is required!" });
  }
  try {
    const result = await TeachingModel.updateTeaching(Id, data,createdBy, updatedBy);
    if (!result.affectedRows) {
      return res.status(200).json({ Message: "Teaching updated successfully", result });
    }
    res.status(200).json({ Message: "Teaching updated successfully"});
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete a teaching record
export const deleteTeaching = async (req, res) => {
  const id = req.query.Id;
  if (!id) {
    return res.status(400).json({ error: "Teaching ID is required" });
  }
  try {
    const result = await TeachingModel.deleteTeaching(id);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Teaching not found" });
    }
    res.status(200).json({ message: "Teaching deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const updateAllTeachingsController = async (req, res) => {
  try {
    const updates = req.body; // Array of updated rows
    const result = await TeachingModel.updateAllTEACHINGS(updates);
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// controllers/teachingController.js
import { getRooms, listRooms } from '../models/room.models.js';
import { getTimeSlots } from '../models/time.models.js';
import { parseDataSender, sendList } from '../utils/dataList.utils.js';

// Controller to fetch room and time data
export const getRoomData = async (req, res) => {
  try {
    const dataSender = parseDataSender(req.body ?? {});
    const rows = req.method === 'POST' ? await listRooms() : await getRooms();
    if (req.method === 'POST') {
      return sendList(res, rows, {
        DataSender: dataSender,
        SearchFields: ['Id', 'RoomName', 'RoomType', 'Floor'],
        OrderByField: dataSender.OrderBy || 'Id'
      });
    }
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching room data', error: error.message });
  }
};

export const getTimeData = async (req, res) => {
  try {
    const timeSlots = await getTimeSlots(); // Fetch time slots
    res.status(200).json(timeSlots); // Send time slot data as JSON response
  } catch (error) {
    res.status(500).json({ message: 'Error fetching time slot data', error });
  }
};
