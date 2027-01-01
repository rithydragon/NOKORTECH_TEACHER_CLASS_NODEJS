import Course from "../models/course.models.js";
import { errorResponse,successResponse } from "../utils/response.utils.js"
export const getAllCourse = async (req, res) => {
    try {
        const courses = await Course.getCourseData();
        res.json(courses);
    } catch (error) {
        res.status(500).json({ Message: error.message });
    }
};

export const getAllDataById = async (req, res) => {
    try {
        const courseId = req.params.id;
        const course= await Course.getCourseDatabyId(courseId);
        res.json(course);
        console.log(course)
        if (!course) {
            return errorResponse(res, "Class not found", 404);
        }
    } catch (error) {
        errorResponse(res, error.Message)
    }
}

export const createCourse = async (req, res) => {
    const createdBy = req.user.UserId; // Get the authenticated user's ID
    console.log('User ID:', createdBy);
    try {
        const { UserId } = req.user || {}; // Get user details from authentication middleware
        const {
            Code,
            Title,
            TitleEnglish,
            Description,
            Cost,
            Level,
            StartDate,
            EndDate,
            Status,
        } = req.body;
        if(!Title) res.status(400).json({Success: false, Message: 'Title is required!'})

        // Create the course
        const courseId = await Course.create({
            Code,
            Title,
            TitleEnglish,
            Description,
            Cost,
            Level,
            StartDate,
            EndDate,
            Status,
            CreatedBy: UserId, // Set CreatedBy from authenticated user
        });
        return successResponse(res, "Course created successfully", { courseId });

    } catch (error) {
        return errorResponse(res, error.message);
    }
};


export const updateCourse = async (req, res) => {
    const updatedBy = req.user.UserId; // Get the authenticated user's ID
    const courseIdDelete = req.query.Id ?? req.body.Id
    try {
        const {
            Code,
            Title,
            TitleEnglish,
            Description,
            Cost,
            Level,
            StartDate,
            EndDate,
            Status,
        } = req.body;

        // Create the course
        const courseId = await Course.update(courseIdDelete,{
            Code,
            Title,
            TitleEnglish,
            Description,
            Cost,
            Level,
            StartDate,
            EndDate,
            Status,
            UpdatedBy: updatedBy,
        });
        return successResponse(res, "Course created successfully", { courseId });

    } catch (error) {
        return errorResponse(res, error.message);
    }
};


export const deleteCourse = (req,res) => {
    const id = req.query.Id ?? req.body.Id
    try{
        Course.delete(id)
        return successResponse(res, "Course created successfully",200);
    }catch (error) {
        return errorResponse(res, error.message);
    }
}